#pragma once
#if defined(__wasm__)
#define API(name) extern "C" __attribute__((export_name(#name)))
#else
#define API(name) extern "C"
#endif
