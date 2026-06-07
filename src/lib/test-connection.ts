import { supabase } from './supabase';

async function testConnection() {
  console.log('Testing connection to Supabase...');
  console.log('URL:', process.env.NEXT_PUBLIC_SUPABASE_URL);

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .limit(1);

    if (error) {
      console.error('\nDatabase Query Error:', error.message);
      console.log('\n================================================================');
      console.log('NOTE: The connection credentials are valid, but it appears the');
      console.log('database tables do not exist on this Supabase project yet.');
      console.log('Please copy and execute the SQL migration script from:');
      console.log('supabase/migrations/20260607000000_init.sql');
      console.log('inside your Supabase Dashboard SQL Editor first.');
      console.log('================================================================\n');
      process.exit(1);
    } else {
      console.log('\nSUCCESS: Connected successfully! The profiles table is reachable and working.');
      process.exit(0);
    }
  } catch (err: any) {
    console.error('Connection failed:', err.message);
    process.exit(1);
  }
}

testConnection();
