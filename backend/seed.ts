async function seedUser() {
  try {
    const response = await fetch('http://localhost:3000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@zapcrm.com',
        password: 'admin',
        name: 'Administrador'
      })
    });

    if (response.ok) {
      console.log('User seeded successfully!');
    } else {
      const data = await response.json();
      console.log('Error seeding user:', data.message || response.statusText);
    }
  } catch (err: any) {
    console.log('Error seeding user:', err.message);
  }
}

seedUser();
