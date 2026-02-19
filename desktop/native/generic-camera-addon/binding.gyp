{
  "targets": [
    {
      "target_name": "generic_camera_addon",
      "sources": [
        "src/generic_camera_addon.mm",
        "src/mac/avfoundation_camera.mm"
      ],
      "include_dirs": [
        "<!(node -e \"require('nan')\")"
      ],
      'conditions': [
        ['OS=="mac"', {
          'xcode_settings': {
            'OTHER_LDFLAGS': [
              '-framework Foundation',
              '-framework AVFoundation',
              '-framework CoreMedia',
              '-framework CoreVideo'
            ],
            'GCC_ENABLE_CPP_EXCEPTIONS': 'YES',
            'CLANG_ENABLE_OBJC_ARC': 'YES',
            'CLANG_CXX_LANGUAGE_STANDARD': 'c++17',
            'MACOSX_DEPLOYMENT_TARGET': '10.13'
          }
        }],
        ['OS=="win"', {
          'sources': [
            'src/win/dshow_camera.cpp'
          ],
          "libraries": [
            "-lstrmiids.lib",
            "-lole32.lib",
            "-loleaut32.lib",
            "-luuid.lib"
          ]
        }],
        ['OS=="linux"', {
          # We will use a pre-built library for linux for now
        }]
      ]
    }
  ]
}
