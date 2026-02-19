#!/usr/bin/env node

/**
 * Simple test - just camera controls, no streaming callback
 * This will help isolate the crash issue
 */

const { ToupCamCamera } = require('./index.js');

async function testBasicFunctions() {
    console.log('🧪 Testing Basic ToupCam Functions (No Streaming)...\n');
    
    const camera = new ToupCamCamera();
    
    try {
        // Test 1: Open camera
        console.log('🔍 Test 1: Opening camera...');
        const cameraInfo = await camera.open();
        console.log('✅ Camera opened:', cameraInfo);
        
        // Test 2: Get exposure multiple times
        console.log('\n⚙️ Test 2: Getting exposure settings...');
        for (let i = 0; i < 3; i++) {
            const exposure = await camera.getExposure();
            console.log(`✅ Exposure reading ${i+1}: ${exposure} microseconds`);
        }
        
        // Test 3: Set exposure to different values
        console.log('\n🎛️ Test 3: Setting exposure...');
        const testExposures = [100000, 200000, 150000]; // microseconds
        
        for (const testExp of testExposures) {
            console.log(`Setting exposure to ${testExp}μs...`);
            const success = await camera.setExposure(testExp);
            console.log(`✅ Set result: ${success}`);
            
            // Read back to confirm
            const currentExp = await camera.getExposure();
            console.log(`📖 Current exposure: ${currentExp}μs`);
        }
        
        // Test 4: Camera info
        console.log('\n📊 Test 4: Camera information...');
        const info = camera.getInfo();
        console.log('✅ Camera info:', info);
        console.log(`✅ Is opened: ${camera.isOpened()}`);
        console.log(`✅ Is streaming: ${camera.isStreamingActive()}`);
        
        // Test 5: Close and reopen
        console.log('\n🔄 Test 5: Close and reopen...');
        await camera.stop();
        console.log(`✅ After stop - Is opened: ${camera.isOpened()}`);
        
        // Reopen
        const newInfo = await camera.open();
        console.log('✅ Reopened:', newInfo);
        
        console.log('\n🎉 All basic functions work perfectly!');
        console.log('📋 Ready to debug streaming callback safely.');
        
        await camera.stop();
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        await camera.stop();
        process.exit(1);
    }
}

testBasicFunctions().catch(console.error);
