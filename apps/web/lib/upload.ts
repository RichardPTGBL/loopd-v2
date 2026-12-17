/** POST a FormData body and report upload progress (0 to 100). Rejects with Error(code) carrying `status`. */
export function postWithProgress(url: string, body: FormData, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
        return;
      }
      let code = "upload_failed";
      try {
        code = (JSON.parse(request.responseText) as { error?: string }).error ?? code;
      } catch {}
      reject(Object.assign(new Error(code), { status: request.status }));
    };
    request.onerror = () => reject(new Error("upload_failed"));
    request.send(body);
  });
}
