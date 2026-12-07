import {readFile} from 'node:fs/promises';
import {Pool} from 'pg';
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
  await pool.query(await readFile(new URL('../db/001-initial.sql',import.meta.url),'utf8'));
  console.info('Transfer Demo migration applied');
}finally{await pool.end();}
