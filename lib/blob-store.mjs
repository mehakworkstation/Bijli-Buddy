import {get, put, BlobPreconditionFailedError} from '@vercel/blob';

export function privateHomes(client={get,put}){
  async function read(key){
    const file=await client.get(key,{access:'private',useCache:false});
    if(!file)return null;
    if(!file.blob.etag)throw new Error('Missing storage version');
    const {revision,state}=await new Response(file.stream).json();
    if(!Number.isSafeInteger(revision)||revision<1||!state)throw new Error('Invalid storage record');
    return {state,revision,etag:file.blob.etag};
  }
  async function write(key,record,etag){
    try{
      // Never overwrite an intervening update, including simultaneous first saves.
      await client.put(key,JSON.stringify(record),{
        access:'private',contentType:'application/json',addRandomSuffix:false,
        ...(etag?{ifMatch:etag}:{allowOverwrite:false})
      });
      return true;
    }catch(err){
      if(err instanceof BlobPreconditionFailedError)return false;
      if(!etag&&await read(key))return false;
      throw err;
    }
  }
  return {read,write};
}
