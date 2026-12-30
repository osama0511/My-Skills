// X with everything the examples can do (moods, comet, waves, spoon tap, giant, snow ...) but without their shots
import{setup}from"./setup.js";
export async function library(F,wild=false){const X=await setup(F);for(const m of["king","comet","giant","ending"])await(await import(`./ex_${m}.js`)).default(X);if(wild)await(await import("./ex_wild.js")).default(X);X.S.length=0;return X}
