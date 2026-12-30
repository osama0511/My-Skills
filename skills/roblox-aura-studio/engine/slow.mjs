// when does a story moment happen in the finished video? (for sound and captions)
// node slow.mjs <shot start> <shot end> "[[8.7,1],[8.9,.15],[10.3,.15],[10.5,1]]" 9.1 9.4
import{slowMap}from"./slow.js";const[a,b,k,...s]=process.argv.slice(2),M=slowMap(JSON.parse(k.replace(/(^|[\[,\s-])\./g,"$10.")),+a,+b);console.log("story time at the end of the shot:",M.end.toFixed(3));for(const t of s)console.log("story",t,"= real",M.inv(+t).toFixed(3))
