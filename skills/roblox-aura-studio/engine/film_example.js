// the whole example film "Never cut the line" (71.6 s, 40 shots) to look at and learn from. LEN=71.583. Make your own story, do not upload this one
import{setup}from"./setup.js";import{make}from"./captions.js";import{L}from"./ex_line_captions.js";
export async function build(F){const X=await setup(F);for(const m of["king","comet","giant","ending"])await(await import(`./ex_${m}.js`)).default(X);X.S.sort((a,b)=>a.t0-b.t0);return{shots:X.S,enter(){},overlay:make(L)}}
