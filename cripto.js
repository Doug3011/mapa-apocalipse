// Criptografia dos locais do mestre: AES-GCM 256 com chave derivada da senha por PBKDF2-SHA256.
// Usa só a Web Crypto API do navegador (sem biblioteca). Funciona também no Node 20+.
(function(root){
"use strict";
const te=new TextEncoder(),td=new TextDecoder();
const ITER=310000;
function b64(u8){let s="";for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s);}
function unb64(s){const b=atob(s);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
async function chave(senha,salt,iter){
  const base=await crypto.subtle.importKey("raw",te.encode(senha),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
async function cifrar(obj,senha){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const k=await chave(senha,salt,ITER);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k,te.encode(JSON.stringify(obj))));
  return {formato:"mapa-locais-v1",kdf:"PBKDF2-SHA256",iteracoes:ITER,salt:b64(salt),iv:b64(iv),dados:b64(ct)};}
async function decifrar(env,senha){
  const k=await chave(senha,unb64(env.salt),env.iteracoes||ITER);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(env.iv)},k,unb64(env.dados)); // senha errada => erro
  return JSON.parse(td.decode(pt));}
// texto UTF-8 <-> base64 (para a API do GitHub)
function utf8b64(s){return b64(te.encode(s));}
root.Cripto={cifrar,decifrar,utf8b64};
})(typeof window!=="undefined"?window:globalThis);
