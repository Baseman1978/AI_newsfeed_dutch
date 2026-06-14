import 'dotenv/config';

// Simple script to trigger retranslation multiple times
const BASE_URL = 'http://localhost:3000';

async function retranslateAll() {
  let remaining = 40;
  let batch = 1;
  
  while (remaining > 0) {
    console.log(`\n=== Batch ${batch}: ${remaining} artikelen nog te vertalen ===`);
    
    try {
      const response = await fetch(`${BASE_URL}/api/trpc/admin.retranslateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      
      const result = await response.json();
      console.log('Result:', JSON.stringify(result, null, 2));
      
      if (result.result?.data?.translated) {
        remaining -= result.result.data.translated;
        console.log(`Vertaald: ${result.result.data.translated} artikelen`);
      } else {
        console.log('Geen artikelen vertaald in deze batch');
        break;
      }
      
      batch++;
      
      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error('Error:', error.message);
      break;
    }
  }
  
  console.log('\n=== Hervertaling voltooid ===');
}

retranslateAll();
