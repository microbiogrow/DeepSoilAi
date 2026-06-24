{
  "targets": [
    {
      "target_name": "generic_camera_addon",
      "sources": [
        "src/generic_camera_addon.mm"
      ],
      "include_dirs": [
        "<!(node -e \"require('nan')\")"
      ],
      'conditions': [
        ['OS=="mac"', {
          'sources': [
            "src/mac/avfoundation_camera.mm"
          ],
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
            "src/win/dshow_camera.cpp"
          ],
          'include_dirs': [
            "src/win"
          ],
          'defines': [
            'WIN32_LEAN_AND_MEAN',
            'NOMINMAX'
          ],
          "libraries": [
            "-lstrmiids.lib",
            "-lole32.lib",
            "-loleaut32.lib",
            "-luuid.lib"
          ],
          'msvs_settings': {
            'VCCLCompilerTool': {
              'ExceptionHandling': 1,
              'AdditionalOptions': ['/EHsc', '/std:c++17']
            }
          }
        }],
        ['OS=="linux"', {
          'sources': [
            "src/linux/v4l2_camera.cpp"
          ],
          'include_dirs': [
            "src/linux"
          ],
          'cflags': [
            '-fexceptions',
            '-std=c++17'
          ],
          'cflags_cc': [
            '-fexceptions',
            '-std=c++17'
          ],
          'libraries': [
            '-ljpeg',
            '-lv4l2'
          ]
        }]
      ]
    }
  ]
}
