'use strict';
const copy=document.querySelector('#copy-command');
const command=document.querySelector('#activation-command');
const status=document.querySelector('#copy-status');
if (navigator.clipboard?.writeText) {
  copy.hidden=false;
  copy.addEventListener('click', async()=>{
    try {
      await navigator.clipboard.writeText(command.textContent);
      status.textContent='Terminal command copied.';
      copy.firstChild.textContent='Copied';
    } catch {
      const selection=window.getSelection();
      selection.selectAllChildren(command);
      status.textContent='Command selected. Use Copy on your device.';
      copy.firstChild.textContent='Selected';
    }
  });
}
