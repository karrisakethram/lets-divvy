import { supabase } from './supabase';

async function testCreateGroup() {
  console.log('Testing Group Creation against live Supabase...');
  
  // 1. Try to fetch an existing user/profile to mock the ID
  const { data: profiles, error: profError } = await supabase
    .from('profiles')
    .select('*')
    .limit(2);

  if (profError) {
    console.error('Error fetching profiles:', profError.message);
    console.log('Please make sure you have executed the database migration script in your SQL Editor.');
    process.exit(1);
  }

  if (!profiles || profiles.length === 0) {
    console.log('No profiles found in the profiles table. Please register at least one user first!');
    process.exit(1);
  }

  const creator = profiles[0];
  console.log(`Using mock creator: ${creator.full_name} (${creator.id})`);

  // Try inserting a group directly
  const groupName = `Test Group ${Date.now()}`;
  console.log(`Attempting to insert group: "${groupName}"...`);
  
  const { data: groupData, error: groupError } = await supabase
    .from('groups')
    .insert({
      name: groupName,
      description: 'Diagnostic test group',
      created_by: creator.id
    })
    .select()
    .single();

  if (groupError) {
    console.error('Group insertion failed:', groupError.message);
    console.error('Code:', groupError.code);
    console.error('Details:', groupError.details);
    console.error('Hint:', groupError.hint);
    process.exit(1);
  }

  console.log('Group inserted successfully!', groupData);

  // Try inserting group members
  console.log('Attempting to insert group members...');
  const memberInserts = [
    { group_id: groupData.id, profile_id: creator.id }
  ];

  if (profiles[1]) {
    memberInserts.push({ group_id: groupData.id, profile_id: profiles[1].id });
    console.log(`Adding second member: ${profiles[1].full_name} (${profiles[1].id})`);
  }

  const { error: membersError } = await supabase
    .from('group_members')
    .insert(memberInserts);

  if (membersError) {
    console.error('Members insertion failed:', membersError.message);
    console.error('Code:', membersError.code);
    console.error('Details:', membersError.details);
    console.error('Hint:', membersError.hint);
    process.exit(1);
  }

  console.log('All members inserted successfully!');
  
  // Clean up
  await supabase.from('groups').delete().eq('id', groupData.id);
  console.log('Cleanup complete.');
  process.exit(0);
}

testCreateGroup();
