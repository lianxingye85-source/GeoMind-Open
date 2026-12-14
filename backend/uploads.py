"""Check complete PNG chunks before storing an authenticated canvas export."""
import struct
import zlib


def complete_png(raw):
    data = memoryview(raw)
    offset = 8
    saw_pixels = False
    while offset + 12 <= len(data):
        size = struct.unpack_from(">I", data, offset)[0]
        end = offset + size + 8
        if end + 4 > len(data):
            return False
        kind = bytes(data[offset+4:offset+8])
        if offset == 8 and (kind != b"IHDR" or size != 13):
            return False
        if zlib.crc32(data[offset+4:end]) != struct.unpack_from(">I", data, end)[0]:
            return False
        if kind == b"IDAT" and size:
            saw_pixels = True
        if kind == b"IEND":
            return saw_pixels and not size and end + 4 == len(data)
        offset = end + 4
    return False
