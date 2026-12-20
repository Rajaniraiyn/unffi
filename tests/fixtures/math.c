// Build with mise run fixture.
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#include <stdio.h>

// ── primitives ────────────────────────────────────────────────────────────────

API int8_t   add_i8 (int8_t  a, int8_t  b) { return a + b; }
API int16_t  add_i16(int16_t a, int16_t b) { return a + b; }
API int32_t  add_i32(int32_t a, int32_t b) { return a + b; }
API int64_t  add_i64(int64_t a, int64_t b) { return a + b; }
API uint8_t  add_u8 (uint8_t  a, uint8_t  b) { return a + b; }
API uint16_t add_u16(uint16_t a, uint16_t b) { return a + b; }
API uint32_t add_u32(uint32_t a, uint32_t b) { return a + b; }
API uint64_t add_u64(uint64_t a, uint64_t b) { return a + b; }
API float    add_f32(float  a, float  b) { return a + b; }
API double   add_f64(double a, double b) { return a + b; }

API int32_t  identity_i32(int32_t x) { return x; }
API int64_t  identity_i64(int64_t x) { return x; }
API double   identity_f64(double  x) { return x; }

API bool     gt_i32(int32_t a, int32_t b) { return a > b; }

API void     noop(void) {}

// ── cstring ───────────────────────────────────────────────────────────────────

// Returns a static buffer — safe for single-threaded tests
API const char *greet(const char *name) {
    static char buf[256];
    snprintf(buf, sizeof(buf), "Hello, %s", name);
    return buf;
}

// ── buffer ────────────────────────────────────────────────────────────────────

API int32_t sum_i32(int32_t *buf, int32_t len) {
    int32_t acc = 0;
    for (int32_t i = 0; i < len; i++) acc += buf[i];
    return acc;
}

// ── callbacks ─────────────────────────────────────────────────────────────────

// apply fn(x)
API int32_t apply(int32_t (*fn)(int32_t), int32_t x) { return fn(x); }

// left-fold: reduce(arr, len, init, fn(acc, x) -> acc)
API int32_t reduce_i32(int32_t *arr, int32_t len, int32_t init,
                   int32_t (*fn)(int32_t, int32_t)) {
    int32_t acc = init;
    for (int32_t i = 0; i < len; i++) acc = fn(acc, arr[i]);
    return acc;
}

// bubble sort with caller-supplied comparator (returns negative if a < b)
API void sort_i32(int32_t *arr, int32_t len,
              int32_t (*cmp)(int32_t, int32_t)) {
    for (int32_t i = 0; i < len - 1; i++)
        for (int32_t j = 0; j < len - 1 - i; j++)
            if (cmp(arr[j], arr[j + 1]) > 0) {
                int32_t t = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = t;
            }
}

// calls fn(msg) — demonstrates cstring through a callback arg
API void with_message(void (*fn)(const char *), const char *msg) { fn(msg); }

// Compare addresses without calling the retained function.
API bool same_callback(int32_t (*fn)(int32_t)) {
    static int32_t (*previous)(int32_t);
    bool same = previous == fn;
    previous = fn;
    return same;
}

API uint32_t first_utf16(const uint16_t *text) { return text[0]; }
