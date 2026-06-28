{
  "targets": [
    {
      "target_name": "uvc_camera_addon",
      "sources": [
        "src/uvc_camera_addon.cpp"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")"
      ],
      "conditions": [
        ["OS=='mac'", {
          "link_settings": {
            "libraries": [
              "-luvc",
              "-framework Foundation",
              "-framework CoreMedia",
              "-framework CoreVideo",
              "-framework IOKit"
            ]
          },
          "xcode_settings": {
            "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
            "CLANG_CXX_LIBRARY": "libc++",
            "CLANG_CXX_LANGUAGE_STANDARD": "c++17",
            "MACOSX_DEPLOYMENT_TARGET": "10.13",
            "OTHER_CFLAGS": [
              "-DUVC_HAS_LIBUVC=1"
            ]
          }
        }],
        ["OS=='linux'", {
          "link_settings": {
            "libraries": [
              "-luvc"
            ]
          },
          "cflags": [
            "-DUVC_HAS_LIBUVC=1"
          ],
          "cflags_cc": [
            "-std=c++17"
          ]
        }],
        ["OS=='win'", {
          "link_settings": {
            "libraries": [
              "-luvc"
            ]
          },
          "msvs_settings": {
            "VCCLCompilerTool": {
              "ExceptionHandling": 1,
              "AdditionalOptions": ["/EHsc", "/std:c++17"]
            }
          },
          "defines": [
            "UVC_HAS_LIBUVC=1",
            "WIN32",
            "_WINDOWS"
          ]
        }]
      ],
      "cflags!": ["-fno-exceptions"],
      "cflags_cc!": ["-fno-exceptions"],
      "xcode_settings": {
        "GCC_ENABLE_CPP_EXCEPTIONS": "YES"
      },
      "defines": [
        "NAPI_DISABLE_CPP_EXCEPTIONS"
      ]
    }
  ]
}
