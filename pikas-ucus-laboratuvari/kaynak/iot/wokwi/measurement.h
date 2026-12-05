#pragma once
#include <cmath>
#include <cstdint>
#include <cstddef>
struct PairStats {
  double outside_rms = 0;
  double inside_rms = 0;
  bool outside_clipped = false;
  bool inside_clipped = false;
  size_t count = 0;
};
// Frames: signed 24-bit INMP441 words left-aligned in signed 32-bit slots.
// Even slot = left/outside, odd slot = right/inside. Verify this on the bench.
inline PairStats rmsStereo(const int32_t *words, size_t frames) {
  PairStats result;
  if (!words || !frames) return result;
  double mean[2]={0,0},m2[2]={0,0};
  bool clips[2]={false,false};
  for (size_t i=0;i<frames;i++) {
    for(size_t ch=0;ch<2;ch++) {
      const double x=double(words[2*i+ch])/2147483648.0;
      const double delta=x-mean[ch];
      mean[ch]+=delta/double(i+1);
      m2[ch]+=delta*(x-mean[ch]);
      if(std::fabs(x)>=0.98) clips[ch]=true;
    }
  }
  result.outside_rms=std::sqrt(m2[0]/double(frames));
  result.inside_rms=std::sqrt(m2[1]/double(frames));
  result.outside_clipped=clips[0]; result.inside_clipped=clips[1]; result.count=frames;
  return result;
}
