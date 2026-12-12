// 同一個山谷，在十二個位置、四個粗糙度下的 GGX 鏡面反射近似。
// 輸入六面依序為 +X -X +Y -Y +Z -Z，輸出以八面體投影保存完整球面。
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <vector>
#include <omp.h>

namespace {
constexpr int Face=256, Side=192, Places=12, Layers=4;
constexpr int Pixels=6*Face*Face, Width=Layers*Side;
struct V {
    float x,y,z;
    V operator*(float w) const {return {w*x,w*y,w*z};}
    V operator+(V v) const {return {x+v.x,y+v.y,z+v.z};}
};
V unit(V v){return v*(1/std::sqrt(v.x*v.x+v.y*v.y+v.z*v.z));}
float sign(float v){return v<0?-1.f:1.f;}
float sq(float x){return x*x;}
V normal(int i, int j) {
    float x=2.f*i/(Side-1)-1, y=2.f*j/(Side-1)-1;
    float z=1-std::abs(x)-std::abs(y);
    if(z<0){
        float a=(1-std::abs(y))*sign(x);
        y=(1-std::abs(x))*sign(y);x=a;
    }
    return unit({x,y,z});
}
V read(const V *p, V v) {
    float a=std::abs(v.x),b=std::abs(v.y),c=std::abs(v.z);
    float u,r,d;
    int face;
    if(a>=b&&a>=c){
        d=a;face=v.x<0?1:0;u=v.z*sign(v.x);r=-v.y;
    }else if(b>=c){
        d=b;face=v.y<0?3:2;u=-v.x;r=v.z*sign(v.y);
    }else{
        d=c;face=v.z<0?5:4;u=-v.x*sign(v.z);r=-v.y;
    }
    float k=(.5f*Face)/d;
    u=std::clamp(u*k+(.5f*Face-.5f),0.f,Face-1.0001f);
    r=std::clamp(r*k+(.5f*Face-.5f),0.f,Face-1.0001f);
    int i=(int)u,j=(int)r;
    p+=(face*Face+j)*Face+i;
    float fx=u-i,fy=r-j;
    return (p[0]*(1-fx)+p[1]*fx)*(1-fy)+(p[Face]*(1-fx)+p[Face+1]*fx)*fy;
}
struct Ray {V l;float w;};

std::vector<Ray> kernel(float rough, int count) {
    float sum=0, alpha=sq(rough);
    std::vector<Ray> offsets;
    for(int i=0;i<count;i++) {
        float u=(i+.5f)/count;
        float cos2=(1-u)/(1+(sq(alpha)-1)*u);
        float z=2*cos2-1;
        if(z<=0)continue;
        float d=std::sqrt(1-z*z);
        double a=i*2.399963229728653;
        offsets.push_back({{float(d*std::cos(a)),float(d*std::sin(a)),z},z});
        sum+=z;
    }
    for(auto &r:offsets)r.w/=sum;
    return offsets;
}
// 反解 daylight.js 的 film，在線性空間累積，過曝部分取上限。
float linear(float u){
    float y=std::pow(u/255.f,2.2f);
    float a=2.51f-2.43f*y,b=.03f-.59f*y;
    return std::min(3.5f,(std::sqrt(b*b+.56f*y*a)-b)/(2*a*.77f));
}
uint8_t pack(float x){return uint8_t(std::clamp(std::sqrt(x/3.5f)*255+.5f,0.f,255.f));}
}

int main(int argc,char**argv) {
    if(argc!=4)return 1;
    std::vector<uint8_t> input(Places*Pixels*3);
    std::vector<uint8_t> output(Places*Side*Width*3);
    if(!std::ifstream(argv[1],std::ios::binary).read((char*)input.data(),input.size()))return 2;
    std::array<float,256> lut;
    for(int i=0;i<256;i++)lut[i]=linear(i);
    std::vector<V> sky(Pixels*Places);
    for(size_t i=0;i<sky.size();i++)sky[i]={lut[input[i*3]],lut[input[i*3+1]],lut[input[i*3+2]]};
    std::array<std::vector<Ray>,Layers> samples;
    for(int k=0;k<Layers;k++)samples[k]=kernel(.17f+.2f*k,176+152*k);
    omp_set_num_threads(std::clamp(std::atoi(argv[3]),1,16));
    #pragma omp parallel for schedule(dynamic,2)
    for(int row=0;row<Side*Places;row++){
        const V *cube=&sky[(row/Side)*Pixels];
        for(int x=0;x<Side;x++){
            V n=normal(x,row%Side);
            // 在法線周圍建立單位正交基底，取出反射方向附近的環境光。
            float s=sign(n.z), a=-1/(s+n.z), b=n.x*n.y*a;
            V e={1+s*n.x*n.x*a,s*b,-s*n.x};
            V f={b,s+n.y*n.y*a,-n.y};
            for(int k=0;k<Layers;k++){
                V c={0,0,0};
                for(const auto& r:samples[k]) {
                    V l=e*r.l.x+f*r.l.y+n*r.l.z;
                    c=c+read(cube,l)*r.w;
                }
                uint8_t *dst=&output[(row*Width+x+k*Side)*3];
                dst[0]=pack(c.x);dst[1]=pack(c.y);dst[2]=pack(c.z);
            }
        }
    }
    if(!std::ofstream(argv[2],std::ios::binary).write((char*)output.data(),output.size()))return 3;
    return 0;
}
