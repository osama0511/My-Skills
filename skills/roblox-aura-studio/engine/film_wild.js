// three ideas from ex_wild.js: monster 0-2.6 s, handshake breaks a planet 3-6.2 s, a hero whose steps destroy everything 7-12 s. LEN=12
import{library}from"./library.js";
export async function build(F){const X=await library(F);await(await import("./ex_wild.js")).default(X);X.S.sort((a,b)=>a.t0-b.t0);return{shots:X.S,enter(){},overlay:null}}
