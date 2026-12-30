// Cross-origin DSH panels cannot use browser confirm dialogs.
export function confirmAction(message, accept = '确认') {
  if (window.parent === window) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.dataset.dialog = '操作确认';
    dialog.setAttribute('aria-label', '操作确认');
    dialog.innerHTML =
      '<section class="dialog"><header><h2>操作确认</h2></header><div class="inside"></div><footer><button type="button" autofocus>取消</button><button type="button" class="primary"></button></footer></section>';
    dialog.querySelector('.inside').textContent = message;
    const [cancel, ok] = dialog.querySelectorAll('button');
    ok.textContent = accept;
    const finish = (accepted) => {
      if (!dialog.isConnected) return;
      dialog.close();
      dialog.remove();
      resolve(accepted);
    };
    ok.onclick = () => finish(true);
    cancel.onclick = () => finish(false);
    dialog.oncancel = (event) => {
      event.preventDefault();
      finish(false);
    };
    dialog.onclick = (event) => {
      if (event.target === dialog) finish(false);
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
