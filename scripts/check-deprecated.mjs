import ts from "typescript";
const cfg=ts.readConfigFile("tsconfig.json",ts.sys.readFile);
const parsed=ts.parseJsonConfigFileContent(cfg.config,ts.sys,process.cwd());
const program=ts.createProgram(parsed.fileNames,parsed.options);
const checker=program.getTypeChecker();
let files=0,calls=0;const deprecated=[];
for(const source of program.getSourceFiles()){
 if(source.isDeclarationFile||!source.fileName.startsWith(process.cwd()+"/src/"))continue;
 files++;
 function walk(node){
  if(ts.isCallExpression(node)||ts.isNewExpression(node)){
   calls++;const signature=checker.getResolvedSignature(node);
   const tags=signature?.getJsDocTags()??[];
   if(tags.some(tag=>tag.name==="deprecated")){
    const {line}=source.getLineAndCharacterOfPosition(node.getStart());deprecated.push(source.fileName.replace(process.cwd()+"/","")+":"+(line+1)+": "+node.expression.getText(source));
   }
  }
  ts.forEachChild(node,walk);
 }
 walk(source);
}
console.log(JSON.stringify({files,calls,deprecated},null,2));
