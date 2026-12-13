// 雲山巨城的活動零件。相同零件組在自己的座標下投射半球射線，避免把固定世界的陰影畫進會動的物件。
// 每個頂點正反各保留兩個距離的可見度，兼顧厚木樑上的鐵箍與只有一層面的布帆。
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <vector>

using V=std::array<float,3>;
using Shade=std::array<uint8_t,4>;
V operator+(V a,V b){return {a[0]+b[0],a[1]+b[1],a[2]+b[2]};}
V operator-(V a,V b){return {a[0]-b[0],a[1]-b[1],a[2]-b[2]};}
V operator*(V a,float k){return {a[0]*k,a[1]*k,a[2]*k};}
V cross(V a,V b){return {a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]};}
float dot(V a,V b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
V unit(V a){return a*(1.f/std::sqrt(std::max(1.e-14f,dot(a,a))));}
struct Sample {V p,n;};
struct Triangle {V p,u,v,center;};
static_assert(sizeof(Sample)==24);
static_assert(sizeof(Shade)==4);
struct Ray {
    V p,d,inv;
    Ray(V point,V direction):p(point),d(direction){
        for(int i=0;i<3;i++)inv[i]=std::abs(d[i])<1.e-9f?std::copysign(1.e9f,d[i]):1.f/d[i];
    }
};
struct Node {
    V lo={1e9f,1e9f,1e9f},hi={-1e9f,-1e9f,-1e9f};
    int from=0,until=0,first=-1,axis=0;
    void include(V p){
        for(int i=0;i<3;i++){lo[i]=std::min(lo[i],p[i]);hi[i]=std::max(hi[i],p[i]);}
    }
    bool hit(const Ray &r,float far) const {
        float near=.0001f;
        for(int i=0;i<3;i++){
            float a=(lo[i]-r.p[i])*r.inv[i],b=(hi[i]-r.p[i])*r.inv[i];
            near=std::max(near,std::min(a,b));far=std::min(far,std::max(a,b));
        }
        return near<=far;
    }
};
struct Forest {
    std::vector<Node> bounds;
    std::vector<Triangle> faces;
    void build(int id,int begin,int end){
        Node box,centers;
        for(int j=begin;j<end;j++){
            auto &f=faces[j];box.include(f.p);box.include(f.p+f.u);box.include(f.p+f.v);
            centers.include(f.center);
        }
        box.from=begin;box.until=end;
        if(end-begin>6) {
            V span=centers.hi-centers.lo;
            int k=int(std::max_element(span.begin(),span.end())-span.begin());
            int mid=(begin+end)/2;
            std::nth_element(faces.begin()+begin,faces.begin()+mid,faces.begin()+end,
              [k](const Triangle &a,const Triangle &b){return a.center[k]<b.center[k];});
            box.axis=k;box.first=static_cast<int>(bounds.size());
            bounds.resize(bounds.size()+2);
            build(box.first,begin,mid);
            build(box.first+1,mid,end);
        }
        bounds[id]=box;
    }
    float trace(int id,const Ray &r,float d) const {
        const auto &node=bounds[id];
        if(!node.hit(r,d))return d;
        if(node.first>=0) {
            int k=r.d[node.axis]<0;
            d=trace(node.first+k,r,d);
            return trace(node.first+1-k,r,d);
        }
        for(int j=node.from;j<node.until;j++){
            const auto &f=faces[j];
            V h=cross(r.d,f.v);float det=dot(f.u,h);
            if(std::abs(det)<1.e-10f)continue;
            V q=r.p-f.p;
            float u=dot(q,h)/det;
            if(u<0||u>1)continue;
            V w=cross(q,f.u);
            float v=dot(r.d,w)/det;
            if(v<0||u+v>1)continue;
            float t=dot(f.v,w)/det;
            if(t>.0001f)d=std::min(d,t);
        }
        return d;
    }
    // 半徑為公尺。平方衰減讓射程內外沒有突變。
    Shade shade(const Sample &s,const std::vector<V> &dirs) const {
        V n=unit(s.n);
        if(dot(n,n)<.5f)return {255,255,255,255};
        V u=unit(cross(n,std::abs(n[2])<.84f?V{0,0,1}:V{0,1,0})),v=cross(n,u);
        Shade result;
        for(int side=0;side<=1;side++){
            V axis=n*(side?-1.f:1.f),origin=s.p+axis*.016f;
            float local=0,wide=0;
            for(const auto &r:dirs){
                float t=trace(0,Ray(origin,u*r[0]+v*r[1]+axis*r[2]),14.f);
                float a=std::max(0.f,1.f-t/.94f),b=1.f-t/14.f;
                local+=1.f-a*a;wide+=1.f-b*b;
            }
            result[2*side]=uint8_t(std::round(255.f*local/dirs.size()));
            result[2*side+1]=uint8_t(std::round(255.f*wide/dirs.size()));
        }
        return result;
    }
};

int main(int argc,char **argv){
    if(argc!=4)throw std::invalid_argument("輸入網格、輸出可見度與方向數");
    const int count=std::stoi(argv[3]);
    if(count<4||count>1024)throw std::invalid_argument("方向數必須在 4 至 1024 間");
    std::ifstream src(argv[1],std::ios::binary);
    std::ofstream dst(argv[2],std::ios::binary);
    src.exceptions(std::ios::badbit|std::ios::failbit);
    dst.exceptions(std::ios::badbit|std::ios::failbit);
    std::vector<V> directions;
    for(int i=0;i<count;i++){
        float t=(i+.5f)/count,r=std::sqrt(t),a=2.39996323f*i;
        directions.push_back(V{r*std::cos(a),r*std::sin(a),std::sqrt(1-t)});
    }
    for(;;){
        int num,n;
        src.read(reinterpret_cast<char*>(&num),4);
        if(!num)break;
        src.read(reinterpret_cast<char*>(&n),4);
        if(num<0||num>5000000||n<1||n>5000000)throw std::invalid_argument("零件規模錯誤");
        std::vector<Sample> points(n);
        std::vector<Shade> values(n);
        src.read(reinterpret_cast<char*>(points.data()),n*sizeof(Sample));
        Forest tree;
        tree.faces.resize(num);
        for(auto &f:tree.faces){
            src.read(reinterpret_cast<char*>(&f.p),sizeof(V));
            src.read(reinterpret_cast<char*>(&f.u),sizeof(V));
            src.read(reinterpret_cast<char*>(&f.v),sizeof(V));
            f.center=(f.p+f.u+f.v)*(1.f/3.f);
            f.u=f.u-f.p;f.v=f.v-f.p;
        }
        tree.bounds.resize(1);
        tree.build(0,0,num);
        #pragma omp parallel for schedule(dynamic,96)
        for(int j=0;j<n;j++)values[j]=tree.shade(points[j],directions);
        dst.write(reinterpret_cast<char*>(values.data()),n*sizeof(Shade));
        std::cout<<num<<" 面，"<<n<<" 個測點，每側 "<<count<<" 個方向"<<std::endl;
    }
}
