// 雲山巨城的漫射光場。把實景三角面投到主軸平面，每兩公尺記錄最有機會擋光的材質。
// 每 8 公尺在全立體角上積分天光和一次漫反射。只有靜物參與烘焙，艇與輪仍按秒取陰影。
// g++ -std=c++17 -O3 -fopenmp scripts/cloud_skylight.cpp -o renders/skylight/bake
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <vector>
#include <omp.h>

using byte=std::uint8_t;
using vec=std::array<float,3>;
using std::max;
using std::min;
constexpr int X=1152, Y=512, Z=1856;
constexpr int W=192, H=96, D=384;
constexpr int SX=X/4, SY=Y/4, SZ=Z/4;
constexpr vec start{-1152,-64,-2944};
constexpr int N=SX*SY*SZ;
constexpr float voxel=2;
constexpr int longest=max(X,max(Y,Z));

struct Face {vec a,b,c; float rho;};
static_assert(sizeof(Face)==40);
struct Cluster {byte sample[64]={};};
struct Offset {std::int16_t x,y,z;};
std::vector<Cluster> scene(N);
std::vector<byte> space(N,255);
vec sun;

float dot(vec a,vec b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
vec operator-(vec a,vec b){return {a[0]-b[0],a[1]-b[1],a[2]-b[2]};}
vec cross(vec a,vec b){return {a[1]*b[2]-b[1]*a[2],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-b[0]*a[1]};}
vec position(vec p){
    vec q=p-start;
    for(auto &x:q)x=x/voxel-.5f;
    return q;
}
int cube(int x,int y,int z){return x+SX*(y+SY*z);}
int small(int x,int y,int z){return (x&3)+4*(y&3)+16*(z&3);}
unsigned hash(unsigned k){
    k^=k>>16;k*=0x21f0aaad;k^=k>>15;k*=0x735a2d97;k^=k>>15;
    return k;
}
void project(const Face &f){
    vec a=position(f.a),b=position(f.b),c=position(f.c),u=b-a,v=c-a;
    const vec normal=cross(u,v);
    int k=std::abs(normal[0])>=std::abs(normal[1])?0:1;
    if(std::abs(normal[2])>std::abs(normal[k]))k=2;
    const float area=normal[k];
    if(std::abs(area)<.0000001f)return;
    const int i=(k+1)%3,j=(k+2)%3;
    const int dims[3]={X,Y,Z};
    const int left=max(0,int(std::ceil(min(a[i],min(b[i],c[i])))));
    const int right=min(dims[i]-1,int(std::floor(max(a[i],max(b[i],c[i])))));
    const int top=max(0,int(std::ceil(min(a[j],min(b[j],c[j])))));
    const int bottom=min(dims[j]-1,int(std::floor(max(a[j],max(b[j],c[j])))));
    if(left>right||top>bottom)return;
    const bool plant=f.rho<0;
    const float albedo=plant ? .054f : min(f.rho,.78f);
    const float lit=albedo*std::abs(dot(normal,sun))/std::sqrt(dot(normal,normal));
    const byte strength=byte(std::round(1+255*lit));
    int p[3];
    const float inv=1/area;
    for(p[j]=top;p[j]<=bottom;++p[j])for(p[i]=left;p[i]<=right;++p[i]){
        const float s=p[i]-a[i],t=p[j]-a[j];
        const float h=(s*v[j]-t*v[i])*inv,l=(u[i]*t-u[j]*s)*inv;
        if(h<0||l<0||h+l>1)continue;
        p[k]=int(std::floor(.5f+a[k]+u[k]*h+v[k]*l));
        if(unsigned(p[k])>=unsigned(dims[k]))continue;
        const int ix=cube(p[0]/4,p[1]/4,p[2]/4);
        const int slot=small(p[0],p[1],p[2]);
        if(plant&&hash(ix*64+slot)%100>=38)continue;
        auto &cell=scene[ix].sample[slot];
        cell=max(cell,strength);
        space[ix]=0;
    }
}

// 以 26 個鄰居算出到有實體的方塊之棋盤距離。射線略過整段空氣，靠近物體才逐格走。
void distances(){
    for(int side:{1,-1})for(int it=0;it<N;it++){
        const int i=side>0?it:N-1-it;
        if(space[i]==0)continue;
        const int x=i%SX,y=i/SX%SY,z=i/(SX*SY);
        int span=space[i];
        for(int f=-1;f<=0;f++)for(int g=-1;g<=1;g++)for(int h=-1;h<=1;h++){
            const int o=cube(h,g,f);
            if(o>=0)continue;
            const int qx=x+side*h,qy=y+side*g,qz=z+side*f;
            if(unsigned(qx)>=SX||unsigned(qy)>=SY||unsigned(qz)>=SZ)continue;
            span=min(span,space[i+side*o]+1);
        }
        space[i]=byte(span);
    }
}

struct Ray {
    float east,up,south;
    Offset samples[longest];
    explicit Ray(const vec &dir){
        const float step=1/max(std::abs(dir[0]),max(std::abs(dir[1]),std::abs(dir[2])));
        east=dir[0];up=dir[1];south=dir[2];
        for(int i=0;i<longest;i++){
            const auto snap=[&](int axis){return std::int16_t(std::round(dir[axis]*i*step));};
            samples[i]={snap(0),snap(1),snap(2)};
        }
    }
    // 取第一個相交的表面。0 代表連到外部，1 代表背光。
    int cast(int x,int y,int z,int begin=1)const {
        int i=begin;
        while(i<longest){
            const auto o=samples[i];
            const unsigned a=x+o.x,b=y+o.y,c=z+o.z;
            if(a>=X||b>=Y||c>=Z)return 0;
            const int ix=cube(a/4,b/4,c/4);
            const int d=space[ix];
            if(d==0){
                const int material=scene[ix].sample[small(a,b,c)];
                if(material!=0)return material;
            }
            i+=max(1,4*d-3);
        }
        return 0;
    }
};

// 先只記遮光標記，所有執行緒結束才改反射率。禁止邊採樣邊改動相鄰格的資料。
void shadows(){
    Ray key(sun);
    std::vector<std::uint64_t> shadow(N,0);
    std::uint64_t surfaces=0,shaded=0;
    #pragma omp parallel for schedule(dynamic,512) reduction(+:surfaces,shaded)
    for(int i=0;i<N;i++){
        if(space[i]!=0)continue;
        const int x=i%SX*4,y=i/SX%SY*4,z=i/(SX*SY)*4;
        std::uint64_t mask=0;
        for(int j=0;j<64;j++){
            if(!scene[i].sample[j])continue;
            ++surfaces;
            if(key.cast(x+(j&3),y+((j>>2)&3),z+(j>>4),2)){
                mask|=std::uint64_t(1)<<j;
                ++shaded;
            }
        }
        shadow[i]=mask;
    }
    for(int i=0;i<N;i++)if(shadow[i]){
        for(int j=0;j<64;j++)if(shadow[i]>>j&1)scene[i].sample[j]=1;
    }
    std::cout<<"表面 "<<surfaces<<"，陰影 "<<shaded<<std::endl;
}

void gather(int dirs,const std::filesystem::path &out){
    // 每個探針取一組以黃金角排列的方向。換四種旋轉，打散廊柱後的取樣條紋。
    std::array<std::vector<Ray>,4> angles;
    for(int k=0;k<4;k++){
        angles[k].reserve(dirs);
        for(int i=0;i<dirs;i++){
            const double phi=i*2.399963229728653+k*1.28;
            const double h=(2.*i+1)/dirs-1;
            const double r=std::sqrt(1-h*h);
            angles[k].emplace_back(vec{float(r*std::cos(phi)),float(h),float(r*std::sin(phi))});
        }
    }
    static_assert(sizeof(std::array<byte,6>)==6);
    std::vector<std::array<byte,6>> probes(W*H*D);
    constexpr int mx=(X-W*4)/2,my=0,mz=4*64;
    // 格點中心。範圍為東西 −768…768、高度 −64…704、南北 −2432…640 公尺。
    static_assert(W*4+2*mx==X);
    static_assert(H*4+my<=Y&&D*4+mz<=Z);
    const double startTime=omp_get_wtime();
    #pragma omp parallel for schedule(dynamic,2)
    for(int z=0;z<D;z++){
        const int zz=z*4+mz+2;
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){
            const int xx=x*4+mx+2,yy=y*4+my+2;
            const int index=x+W*(y+H*z);
            const auto &rays=angles[hash(index*1719u)%4];
            float sky=0,warm=0,east=0,south=0,xSide=0,zSide=0;
            for(const auto &a:rays){
                const int reflected=a.cast(xx,yy,zz);
                if(!reflected){
                    if(a.up>0){
                        sky+=a.up;
                        east+=a.east;south+=a.south;
                        xSide+=std::abs(a.east);zSide+=std::abs(a.south);
                    }
                }else if(reflected>1)warm+=reflected-1;
            }
            const auto code=[](float v){return byte(std::clamp(std::round(v*255.f),.0f,255.f));};
            // 朝上、東、西、南、北五面的餘弦加權天光。側向的未遮蔽半天球積分為 π/2。
            // 儲存四側的平均量和三個差值，水平全開放、全閉合時第二張貼圖均為中灰。
            const float scale=4.f/dirs;
            probes[index]={code(.5f*(xSide+zSide)*scale),code(sky*scale),
                code(std::sqrt(warm/(255.f*dirs)*9.f)),
                code(.5f+east*scale),code(.5f+south*scale),code(.5f+(xSide-zSide)*scale)};
        }
        if(z%32==0)std::cout<<"切片 "<<z<<"/"<<D<<" 用時 "<<omp_get_wtime()-startTime<<std::endl;
    }
    std::ofstream stream(out,std::ios::binary);
    stream.write(reinterpret_cast<const char*>(probes.data()),probes.size()*sizeof(probes.front()));
    if(!stream)throw std::runtime_error("光場寫入未完成");
}

int main(int argc,char**argv){
    if(argc!=8)throw std::invalid_argument("參數為三角面檔、輸出檔、面數、取樣數、太陽方向 x y z");
    const int faces=std::stoi(argv[3]),dirs=std::stoi(argv[4]);
    if(dirs<4||dirs%2!=0||dirs>1024)throw std::invalid_argument("方向數應為偶數");
    sun={std::stof(argv[5]),std::stof(argv[6]),std::stof(argv[7])};
    if(std::abs(dot(sun,sun)-1)>.0001f)throw std::invalid_argument("太陽方向必須是單位向量");
    std::ifstream input(argv[1],std::ios::binary);
    if(faces<=0||!input||std::filesystem::file_size(argv[1])!=faces*sizeof(Face))throw std::runtime_error("場景檔不完整");
    const double t=omp_get_wtime();
    Face triangle;
    for(int i=0;i<faces;i++){
        if(!input.read(reinterpret_cast<char*>(&triangle),sizeof(triangle)))throw std::runtime_error("無法讀取面");
        project(triangle);
    }
    std::cout<<"穿過 "<<faces<<" 面，耗時 "<<omp_get_wtime()-t<<std::endl;
    distances();
    shadows();
    std::cout<<"陰影完成，耗時 "<<omp_get_wtime()-t<<std::endl;
    gather(dirs,argv[2]);
    std::cout<<"完成，耗時 "<<omp_get_wtime()-t<<std::endl;
}
