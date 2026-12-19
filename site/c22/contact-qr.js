(() => {
  const img = document.getElementById('contactQrImage');
  const caption = document.getElementById('contactQrCaption');
  const placeholder = document.getElementById('contactQrPlaceholder');
  const uploadBtn = document.getElementById('contactQrUploadBtn');
  const fileInput = document.getElementById('contactQrFile');
  const status = document.getElementById('contactQrStatus');
  if (!img || !uploadBtn || !fileInput || !status) return;

  const TOKEN_KEY = 'wrapplay.contact-qr.admin-token';
  const MAX_BYTES = 2 * 1024 * 1024;
  const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp']);

  function setStatus(text, isError) {
    status.textContent = text || '';
    status.style.color = isError ? '#ffb4a8' : '';
  }

  function showQr(url) {
    img.src = url;
    img.hidden = false;
    if (placeholder) placeholder.hidden = true;
    if (caption) caption.hidden = false;
  }

  function showPlaceholder() {
    img.hidden = true;
    img.removeAttribute('src');
    if (placeholder) placeholder.hidden = false;
    if (caption) caption.hidden = true;
  }

  async function refresh() {
    try {
      const res = await fetch('/api/contact-qr', { cache: 'no-store' });
      if (!res.ok) {
        showPlaceholder();
        return;
      }
      const data = await res.json();
      if (data && data.url) {
        showQr(data.url);
        if (data.caption && caption) caption.textContent = data.caption;
      } else {
        showPlaceholder();
      }
    } catch {
      showPlaceholder();
    }
  }

  function getToken() {
    let token = '';
    try {
      token = sessionStorage.getItem(TOKEN_KEY) || '';
    } catch {}
    if (token) return token;
    token = (window.prompt('请输入管理密码') || '').trim();
    if (token) {
      try {
        sessionStorage.setItem(TOKEN_KEY, token);
      } catch {}
    }
    return token;
  }

  uploadBtn.addEventListener('click', () => {
    setStatus('');
    if (!getToken()) return;
    fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    if (file.type && !ALLOWED.has(file.type)) {
      setStatus('请选择 PNG、JPG 或 WebP 图片', true);
      return;
    }
    if (file.size > MAX_BYTES) {
      setStatus('图片不能超过 2MB', true);
      return;
    }
    const token = getToken();
    if (!token) return;
    setStatus('正在上传…');
    try {
      const res = await fetch('/api/contact-qr', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-Contact-Qr-Token': token,
        },
        body: file,
      });
      if (res.status === 401) {
        try {
          sessionStorage.removeItem(TOKEN_KEY);
        } catch {}
        setStatus('管理密码不正确', true);
        return;
      }
      if (res.status === 413) {
        setStatus('图片不能超过 2MB', true);
        return;
      }
      if (res.status === 415) {
        setStatus('请选择 PNG、JPG 或 WebP 图片', true);
        return;
      }
      if (!res.ok) throw new Error('upload_failed');
      const data = await res.json();
      if (data && data.url) showQr(data.url);
      setStatus('二维码已更新，全部访客能看到新图片。');
    } catch {
      setStatus('上传失败，请稍后重试。', true);
    }
  });

  void refresh();
})();
