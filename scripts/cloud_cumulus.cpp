// 高空積雲。以公尺為單位算出 16.384 公里見方的雲帶、光學深度與日光的透射量。
// 最後從山谷上方取半球連續方向，積分成三個係數。鏡頭移動時依雲底高度重投影。
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <vector>
#include <omp.h>

using std::abs;
using std::max;
using std::min;
using std::sqrt;
using byte=std::uint8_t;
constexpr float pi=3.14159265359f;
constexpr float span=16384.f;
constexpr float level=3310.f;
constexpr float height=1536.f;
constexpr float sunX=-.8061801f,sunY=.5446408f,sunZ=-.23117105f;
constexpr int period=128;
std::array<float,period*period*period> field;
float mix(float x,float y,float t){return x+(y-x)*t;}
float sat(float x){return min(1.f,max(0.f,x));}
float s(float x){return x*x*(3.f-2.f*x);}
float smooth(float a,float b,float t){return s(sat((t-a)/(b-a)));}
float cell(int x,int y,int z){
    return field[(x&127)+period*((y&127)+period*(z&127))];
}
float value(int size,float fx,float fy,float fz){
    const int x=int(std::floor(fx)),y=int(std::floor(fy)),z=int(std::floor(fz));
    const float u=s(fx-x),v=s(fy-y),w=s(fz-z);
    const int mask=size-1;
    const int i=x&mask,j=(x+1)&mask,k=z&mask,m=(z+1)&mask;
    const auto row=[&](int h,int t){
        return mix(cell(i,h,t),cell(j,h,t),u);
    };
    return mix(mix(row(y,k),row(y+1,k),v),mix(row(y,m),row(y+1,m),v),w);
}

// 以平鋪的最近點距離做出捲起的渦，並以較細的噪聲侵蝕邊界。
float puff(int n,float x,float y,float z){
    const int i=int(std::floor(x)),j=int(std::floor(y)),k=int(std::floor(z)),mask=n-1;
    float dist=2;
    for(int w=k-1;w<=k+1;w++)for(int v=j-1;v<=j+1;v++)for(int u=i-1;u<=i+1;u++){
        const int a=u&mask,b=w&mask;
        const float dx=x-(u+.5f+.432f*cell(a,v,b));
        const float dy=y-(v+.5f+.447f*cell(a,v+39,b));
        const float dz=z-(w+.5f+.436f*cell(a,v+81,b));
        dist=min(dist,dx*dx+dy*dy+dz*dz);
    }
    return 1.f-sqrt(dist);
}

float shape(float u,float h,float v){
    const float shear=h*.013f;
    float x=u+.34f+shear,z=v+.634f;
    const float broad=.502f*value(4,x*4,22,z*4)+.321f*value(8,x*8,1,z*8);
    const float patch=.184f*value(16,x*16,6,z*16)+.083f*value(32,x*32,3,z*32);
    const float h0=.132f+.064f*value(8,x*8,7,z*8)+.031f*value(32,x*32,23,z*32);
    const float y=h-h0;
    const float curve=.724f*y*y+.416f*y;
    float body=broad+patch-.062f-curve+min(.0f,6.f*y);
    if(body<-.622f)return 0;
    const float t=h*(height/span);
    const float x1=x+.014f*value(8,x*8,7+12*t,z*8);
    const float z1=z+.017f*value(8,x*8,16+14*t,z*8);
    float detail=.192f*value(32,32*x1,32*t,32*z1)+.106f*value(64,64*x,64*t,64*z);
    const float high=value(128,128*x,128*t,128*z);
    const float wisps=.059f*high+.037f*value(256,256*x,256*t,256*z);
    detail+=wisps;
    const float bendX=x1+.007f*detail+.002f*high;
    const float bendZ=z1+.013f*detail+.004f*high;
    body+=.323f*(puff(16,bendX*16,t*19,bendZ*16)-.5f)+detail;
    if(body<-.21f)return 0;
    body+=.185f*(puff(64,x*64,t*69,z*64)-.47f);
    float cover=smooth(-.034f,.229f,body);
    cover*=(1.-smooth(.821f,.992f,h))*smooth(-.099f,.037f,y);
    return sat(cover*(.77f+.36f*wisps+.17f*value(32,32*x,32*t+11,32*z)));
}
struct Cell {byte density,direct,ambient;};
struct Light {float d,g,b;};
struct Film {byte red,green,blue;};
byte code(float a){return byte(std::round(sat(a)*255.f));}
Light channel(Cell p){return {p.density/255.f,p.direct/255.f,p.ambient/255.f};}
Light blend(Light a,Light b,float t){return {mix(a.d,b.d,t),mix(a.g,b.g,t),mix(a.b,b.b,t)};}
int n,h;
float pitch;
std::vector<Cell> vox;

int indexAt(int x,int y,int z){return (x&(n-1))+n*((z&(n-1))+y*n);}
void integrate(const char *shadowPath){
    const double start=omp_get_wtime();
    #pragma omp parallel for schedule(dynamic,1)
    for(int y=0;y<h;y++){
        for(int z=0;z<n;z++)for(int x=0;x<n;x++){
            vox[indexAt(x,y,z)]={code(shape((x+.5f)/n,(y+.5f)/h,(z+.5f)/n)),0,0};
        }
    }
    std::cout<<"密度 "<<omp_get_wtime()-start<<std::endl;
    // 自雲頂向下逐層積分，沿太陽方向在相鄰四個格點間插值遮陽量。
    std::vector<float> above(n*n),next(n*n),lid(n*n);
    const int i=int(std::floor(sunX/sunY)),k=int(std::floor(sunZ/sunY));
    const float u=sunX/sunY-i,w=sunZ/sunY-k;
    double cloud=0;
    for(int y=h-1;y>=0;y--){
        #pragma omp parallel for schedule(static) reduction(+:cloud)
        for(int z=0;z<n;z++){
            for(int x=0;x<n;x++){
                const int ix=x+n*z;
                auto ray=[&](int j){return mix(above[indexAt(x+i,0,z+k+j)],above[indexAt(x+i+1,0,z+k+j)],u);};
                const float shadow=mix(ray(0),ray(1),w);
                auto &p=vox[indexAt(x,y,z)];
                const float a=p.density/255.f*.0107f*pitch;
                const float tau=shadow+.43f*a/sunY;
                next[ix]=shadow+a/sunY;
                lid[ix]+=a;
                p.direct=code(.649f*std::exp(-tau)+.351f*std::exp(-.199f*tau));
                p.ambient=code(.28f*std::exp(-.35f*tau)+.72f*std::exp(-.34f*lid[ix]));
                cloud+=p.density/255.f;
            }
        }
        above.swap(next);
    }
    // 由光線穿出雲底處往回查太陽光的消光量，地景與空中的雲共用同一個風向與遮蔽。
    std::vector<byte> shade(n*n);
    for(int j=0;j<n*n;j++)shade[j]=code(1.f-std::exp(-above[j]));
    std::ofstream file(shadowPath,std::ios::binary);
    file.write(reinterpret_cast<const char*>(shade.data()),shade.size());
    if(!file)throw std::runtime_error("無法儲存雲影");
    std::cout<<"陰影 "<<omp_get_wtime()-start<<"，平均濃度 "<<cloud/vox.size()<<std::endl;
}

Light sample(float px,float py,float pz){
    const int x=int(std::floor(px)),y=int(py),z=int(std::floor(pz));
    const float u=px-x,v=py-y,w=pz-z;
    const auto plane=[&](int j){
        auto row=[&](int t){
            const auto a=channel(vox[indexAt(x,j,t)]);
            const auto b=channel(vox[indexAt(x+1,j,t)]);
            return blend(a,b,u);
        };
        return blend(row(z),row(z+1),w);
    };
    return blend(plane(y),plane(y+1),v);
}

Film project(float az,float tilt){
    if(tilt<.038f)return {0,0,0};
    const float vertical=std::sin(tilt);
    const float dx=std::sin(az)*std::cos(tilt)/vertical;
    const float dz=-std::cos(az)*std::cos(tilt)/vertical;
    float sum=0,direct=0,ambient=0,trans=1;
    const int steps=int(std::ceil(h/max(.26f,vertical)));
    const float length=height/(steps*vertical);
    for(int j=0;j<steps;j++){
        const float y=(.5f+j)/steps;
        float v=max(.001f,min(h-1.001f,y*h-.5f));
        const float t=(level+height*y)/pitch;
        const auto point=sample(t*dx-.5f,v,t*dz-.5f);
        if(point.d<.002f)continue;
        const float f=1.f-std::exp(-point.d*length*.0107f);
        const float weight=trans*f;
        sum+=weight;
        direct+=weight*point.g;
        ambient+=weight*point.b;
        trans-=weight;
        if(trans<.00067f)break;
    }
    const float fade=smooth(.038f,.16f,tilt);
    return {code(sum*fade),code(direct*fade),code(ambient*fade)};
}

int main(int argc,char**argv){
    if(argc!=7)throw std::invalid_argument("雲體格數、方向寬度、高度、種子、雲圖、雲影");
    n=std::stoi(argv[1]);
    const int w=std::stoi(argv[2]),rows=std::stoi(argv[3]);
    if(n<128||n>2048||(n&(n-1))||w<4||w>8192||rows<1||rows>4096)throw std::invalid_argument("雲圖尺寸錯誤");
    pitch=span/n;
    h=int(height/pitch);
    unsigned seed=std::stoul(argv[4]);
    for(auto& v:field){
        seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
        v=(seed>>8)/8388608.f-1.f;
    }
    vox.resize(n*n*h);
    integrate(argv[6]);
    const double start=omp_get_wtime();
    std::vector<Film> sky(w*rows);
    std::uint64_t fill=0,lit=0;
    #pragma omp parallel for schedule(dynamic,4) reduction(+:fill,lit)
    for(int y=0;y<rows;y++){
        const float a=(y+.5f)/rows*pi*.5f;
        for(int x=0;x<w;x++){
            const float yaw=((x+.5f)/w-.5f)*pi*4.f/3.f;
            const auto p=project(yaw,a);
            fill+=p.red;lit+=p.green;
            sky[x+y*w]=p;
        }
    }
    std::cout<<"投射 "<<omp_get_wtime()-start<<"，雲量 "<<double(fill)/(255.*w*rows)<<"，受光 "<<double(lit)/(1.+fill)<<std::endl;
    static_assert(sizeof(Film)==3);
    std::ofstream out(argv[5],std::ios::binary);
    out.write(reinterpret_cast<const char*>(sky.data()),sky.size()*3);
    if(!out)throw std::runtime_error("無法寫入雲圖");
}
