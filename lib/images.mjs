import { problem } from './store.mjs';
const maxBytes=350_000;

export function readImage(value) {
  if (typeof value!=='string'||value.length>Math.ceil(maxBytes*4/3)+30) throw problem(400,'Each photo must be under 350 KB.');
  const match=/^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw problem(400,'Choose a JPEG, PNG or WebP image.');
  const [,type,encoded]=match;
  const bytes=Buffer.from(encoded,'base64');
  const valid=type==='png'?bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a':type==='jpeg'?bytes.subarray(0,3).toString('hex')==='ffd8ff':bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  if (!valid||bytes.length>maxBytes) throw problem(400,'Choose a valid image under 350 KB.');
  return 'data:image/'+type+';base64,'+bytes.toString('base64');
}

export function imageField(label,key,current) {
  const image=current?'<img class="media-thumb" src="'+current+'" alt="">':'';
  return '<div class="media-field">'+image+'<label>'+label+'<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="'+key+'"></label>'+
    '<input type="hidden" name="'+key+'">'+(current?'<label class="check"><input type="checkbox" name="remove_'+key+'"> Remove current image</label>':'')+'</div>';
}

export function preserveImage(form,key,current) {
  if (form[key]) return readImage(form[key]);
  return form['remove_'+key]?'':current??'';
}
