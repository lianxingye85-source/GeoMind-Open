"""Finish the entire export before serving it, without keeping a second body in RAM."""
import gzip
import io
import json
import tempfile
import zipfile

from flask import request, send_file


def export_response(data, *, filename=None, entries=None):
    """Serve a JSON manifest or an iterable of ZIP (name, contents) entries.

    Spool large responses to an automatically removed temporary file. This gives
    the browser Content-Length and keeps failures recoverable before any headers
    are sent. WSGI owns the file after a successful return, including on abort.
    """
    stream = tempfile.SpooledTemporaryFile(max_size=2 * 1024 * 1024)
    compress = entries is None and request.accept_encodings['gzip'] > 0
    try:
        if entries is not None:
            with zipfile.ZipFile(stream, 'w', zipfile.ZIP_DEFLATED, compresslevel=3) as archive:
                for name, content in entries:
                    archive.writestr(name, content)
            mime = 'application/zip'
        else:
            output = gzip.GzipFile(fileobj=stream, mode='wb', compresslevel=3, mtime=0) if compress else stream
            # Buffered writes prevent a gzip call for each individual JSON token.
            text = io.TextIOWrapper(output, encoding='utf-8')
            try:
                json.dump(data, text, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
            finally:
                text.detach()
                if compress:
                    output.close()
            mime = 'application/json'
        length = stream.tell()
        stream.seek(0)
        response = send_file(stream, mimetype=mime, conditional=False, etag=False,
                             download_name=filename, as_attachment=bool(filename))
        response.content_length = length
        if entries is None:
            response.vary.add('Accept-Encoding')
        if compress:
            response.headers['Content-Encoding'] = 'gzip'
        return response
    except BaseException:
        stream.close()
        raise
