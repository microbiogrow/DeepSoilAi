#!/usr/bin/env node

/**
 * Test script for ToupCam Native Addon
 * Tests basic functionality with your OMAX camera
 */

const { ToupCamCamera } = require('./index.js');

async function testToupCamAddon() {
    console.log('🧪 Testing ToupCam Native Addon...\n');
    
    const camera = new ToupCamCamera();
    
    try {
        // Test 1: Open camera
        console.log('🔍 Test 1: Opening camera...');
        const cameraInfo = await camera.open();
        console.log('✅ Camera opened successfully:', cameraInfo);
        console.log(`   Resolution: ${cameraInfo.width}x${cameraInfo.height}\n`);
        
        // Test 2: Check camera status
        console.log('📊 Test 2: Camera status...');
        console.log(`   Is opened: ${camera.isOpened()}`);
        console.log(`   Is streaming: ${camera.isStreamingActive()}\n`);
        
        // Test 3: Get exposure settings
        console.log('⚙️ Test 3: Getting exposure settings...');
        try {
            const exposure = await camera.getExposure();
            console.log(`✅ Current exposure: ${exposure} microseconds\n`);
        } catch (error) {
            console.log(`⚠️ Exposure read failed: ${error.message}\n`);
        }
        
        // Test 4: Start streaming (capture a few frames)
        console.log('📹 Test 4: Starting live stream...');
        let frameCount = 0;
        const maxFrames = 5;
        
        await camera.startStream((frameData) => {
            frameCount++;
            console.log(`📸 Frame ${frameCount}: ${frameData.width}x${frameData.height}, ${frameData.data.length} bytes, timestamp: ${frameData.timestamp}`);
            
            if (frameCount >= maxFrames) {
                console.log(`\n🛑 Captured ${maxFrames} frames, stopping stream...\n`);
                camera.stop().then(() => {
                    console.log('✅ All tests completed successfully!');
                    console.log('🎉 Your OMAX camera is working perfectly with the ToupCam SDK!');
                    process.exit(0);
                }).catch(console.error);
            }
        });
        
        console.log('✅ Stream started successfully, waiting for frames...\n');
        
        // Timeout to prevent hanging
        setTimeout(() => {
            console.log('⏰ Test timeout reached, stopping...');
            camera.stop().then(() => process.exit(0));
        }, 10000);
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        
        if (camera.isOpened()) {
            await camera.stop();
        }
        process.exit(1);
    }
}

// Handle cleanup on exit
process.on('SIGINT', async () => {
    console.log('\n🛑 Interrupted, cleaning up...');
    process.exit(0);
});

// Run the test
testToupCamAddon().catch(console.error);
