// No libc or imports required.
int add(int a, int b) { return a + b; }
unsigned int bits(void) { return ~0u; }
unsigned long long wide(void) { return ~0ull; }
_Bool invert(_Bool value) { return !value; }
int promote(signed char value) { return value; }
