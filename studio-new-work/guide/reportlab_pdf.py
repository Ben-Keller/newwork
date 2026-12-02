"""Read and rewrite the original ReportLab guide PDF (ASCII85+Flate page streams)."""
import base64, re, zlib

class GuidePdf:
    def __init__(self, path):
        self.data = open(path, 'rb').read()
        root = re.search(rb'/Root (\d+) 0 R', self.data[self.data.rindex(b'trailer'):]).group(1)
        pages_ref = re.search(rb'/Pages (\d+) 0 R', self.obj(int(root))).group(1)
        kids = re.search(rb'/Kids \[([^\]]*)\]', self.obj(int(pages_ref))).group(1)
        self.pages = [int(x) for x in re.findall(rb'(\d+) 0 R', kids)]

    def obj(self, n, data=None):
        return re.search(rb'(?<![0-9])%d 0 obj\s*(.*?)endobj' % n, data or self.data, re.S).group(1)

    def content_id(self, index):
        return int(re.search(rb'/Contents (\d+) 0 R', self.obj(self.pages[index])).group(1))

    def stream(self, index):
        o = self.obj(self.content_id(index))
        s = o.index(b'stream') + len(b'stream'); s += 1 if o[s:s+1] == b'\n' else 2
        raw = o[s:o.rindex(b'endstream')].strip()
        if raw.endswith(b'~>'): raw = raw[:-2]
        return zlib.decompress(base64.a85decode(raw)) if b'ASCII85' in o[:200] else zlib.decompress(raw)

    def write(self, path, replacements):
        """replacements: {page_index: new_stream_bytes}"""
        out = self.data
        for index, stream in replacements.items():
            n = self.content_id(index)
            m = re.search(rb'(?<![0-9])%d 0 obj\s*(.*?)endobj' % n, out, re.S)
            comp = zlib.compress(stream, 9)
            body = b'<< /Filter /FlateDecode /Length %d >>\nstream\n' % len(comp) + comp + b'\nendstream\n'
            out = out[:m.start(1)] + body + out[m.end(1):]
        head = out[:out.rindex(b'xref')]
        offs = {}
        for m in re.finditer(rb'(?:^|\n)(\d+) 0 obj', head):
            offs[int(m.group(1))] = m.start() + (1 if head[m.start():m.start()+1] == b'\n' else 0)
        size = max(offs) + 1
        xref = [b'xref\n0 %d\n' % size, b'0000000000 65535 f \n']
        xref += [b'%010d 00000 n \n' % offs[i] if i in offs else b'0000000000 65535 f \n' for i in range(1, size)]
        trailer = out[out.rindex(b'trailer'):out.rindex(b'startxref')]
        open(path, 'wb').write(head + b''.join(xref) + trailer + b'startxref\n%d\n%%%%EOF\n' % len(head))

if __name__ == '__main__':
    import sys
    pdf = GuidePdf(sys.argv[1])
    sys.stdout.write(pdf.stream(int(sys.argv[2]) - 1).decode('latin-1'))
