import struct, sys
def check(path):
    with open(path, 'rb') as f: data = f.read(1024)
    if data[:4] != b'\x7fELF': return 'Not ELF'
    cls = data[4]; endian = '<' if data[5] == 1 else '>'
    if cls == 2:
        phoff = struct.unpack_from(endian + 'Q', data, 32)[0]
        phesz = struct.unpack_from(endian + 'H', data, 54)[0]
        phn   = struct.unpack_from(endian + 'H', data, 56)[0]
        for i in range(phn):
            ph = phoff + i * phesz
            if struct.unpack_from(endian + 'I', data, ph)[0] == 1:
                o = ph + 48
                return struct.unpack_from(endian + 'Q', data, o)[0]
    return 'Unknown'
print(f"libhermes.so: {check('android/app/build/tmp_aab_unzipped/base/lib/arm64-v8a/libhermes.so')}")
print(f"libexpo-modules-core.so: {check('android/app/build/tmp_aab_unzipped/base/lib/arm64-v8a/libexpo-modules-core.so')}")
print(f"libappmodules.so: {check('android/app/build/tmp_aab_unzipped/base/lib/arm64-v8a/libappmodules.so')}")
