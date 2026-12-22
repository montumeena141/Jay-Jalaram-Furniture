import { language, localize, translate } from './language.mjs';

const theme=document.querySelector('select[data-theme]');
const languageSelect=document.querySelector('[data-language]');
const scheme=matchMedia('(prefers-color-scheme: dark)');
function setTheme() {
  const value=localStorage.getItem('jj-theme')??'system';
  const dark=value==='dark'||value==='system'&&scheme.matches;
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.querySelector('meta[name=theme-color]').content=dark?'#211c19':'#f7f3ed';
  if (theme) theme.value=value;
}
setTheme();
scheme.addEventListener('change',setTheme);
theme?.addEventListener('change',()=>{localStorage.setItem('jj-theme',theme.value);setTheme();});
if (languageSelect) languageSelect.value=language();
localize();
languageSelect?.addEventListener('change',()=>{
  localStorage.setItem('jj-language',languageSelect.value);
  localize();
});

let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
const install=document.querySelector('[data-install]');
if (install&&window.isSecureContext&&!matchMedia('(display-mode: standalone)').matches) {
  install.hidden=false;
  install.addEventListener('click',async()=>{
    if (installPrompt) {
      await installPrompt.prompt();
      installPrompt=undefined;
    } else {
      const help=document.querySelector('[data-install-help]');
      help.hidden=false;
      help.textContent=translate('Open your browser menu and choose Install app or Add to Home Screen.');
    }
  });
  window.addEventListener('appinstalled',()=>{install.hidden=true;});
}

document.querySelectorAll('[data-print]').forEach(button=>button.addEventListener('click',()=>window.print()));
for (const field of document.querySelectorAll('[data-photo]')) {
  const form=field.form;
  field.addEventListener('change',()=>{
    const target=form.elements.namedItem(field.dataset.photo);
    target.value='';
    field.setCustomValidity('');
    const file=field.files[0];
    if (!file) return;
    if (file.size>350000) {
      field.setCustomValidity('Choose an image under 350 KB.');
      field.reportValidity();
      return;
    }
    field.setCustomValidity('Reading image…');
    const reader=new FileReader();
    reader.onload=()=>{
      if (field.files[0]!==file) return;
      target.value=reader.result;
      field.setCustomValidity('');
    };
    reader.onerror=()=>{if(field.files[0]===file) field.setCustomValidity('The image could not be read.');};
    reader.readAsDataURL(file);
  });
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').then(registration=>{
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if (worker.state==='installed'&&navigator.serviceWorker.controller) {
          const note=document.createElement('p');
          note.className='panel';
          note.textContent='An update is ready. Close all app tabs and reopen to apply it.';
          document.body.append(note);
        }
      });
    });
  }).catch(()=>{});
}
