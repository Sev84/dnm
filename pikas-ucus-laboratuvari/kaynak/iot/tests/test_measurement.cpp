#include "../wokwi/measurement.h"
#include <cassert>
#include <iostream>
#include <vector>
int main(){
 const size_t n=2048; std::vector<int32_t> w(n*2);
 for(size_t i=0;i<n;i++){
  double sine=std::sin(2*3.141592653589793*32*i/n);
  w[2*i]=(int32_t)((0.2+0.5*sine)*2147483648.0);
  w[2*i+1]=(int32_t)((-0.1+0.125*sine)*2147483648.0);
 }
 auto p=rmsStereo(w.data(),n);
 assert(std::fabs(p.outside_rms-0.5/std::sqrt(2.0))<1e-8);
 assert(std::fabs(p.inside_rms-0.125/std::sqrt(2.0))<1e-8);
 assert(!p.inside_clipped && !p.outside_clipped && p.count==n);
 for(auto& v:w) v=2147483000;
 p=rmsStereo(w.data(),n); assert(p.outside_clipped && p.inside_clipped); assert(p.outside_rms==0);
 assert(rmsStereo(nullptr,10).count==0);assert(rmsStereo(w.data(),0).count==0);
 std::cout<<"PASS: known stereo sine, DC removal, channel separation, clipping, empty buffer\n";
}
