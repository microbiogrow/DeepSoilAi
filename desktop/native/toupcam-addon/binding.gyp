{
  "targets": [
    {
      "target_name": "toupcam_addon",
      "sources": [
        "src/toupcam_wrapper_v2.cpp"
      ],
      "include_dirs": [
        "<!(node -e \"require('nan')\")",
        "../../sdk/toupcam/inc"
      ],
      "conditions": [
        ["OS=='mac'", {
          "libraries": [
            "<(module_root_dir)/../../sdk/toupcam/mac/libtoupcam.dylib",
            "-Wl,-rpath,@loader_path"
          ],
          "xcode_settings": {
            "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
            "CLANG_CXX_LIBRARY": "libc++",
            "CLANG_CXX_LANGUAGE_STANDARD": "c++20",
            "MACOSX_DEPLOYMENT_TARGET": "11.0"
          }
        }],
        ["OS=='win'", {
          "libraries": [
            "<(module_root_dir)/../../sdk/toupcam/win/x64/toupcam.lib"
          ],
          "msvs_settings": {
            "VCCLCompilerTool": {
              "ExceptionHandling": 1,
              "AdditionalOptions": ["/EHsc"]
            }
          },
          "defines": [
            "WIN32",
            "_WINDOWS"
          ]
        }],
        ["OS=='linux'", {
          "libraries": [
            "<(module_root_dir)/../../sdk/toupcam/linux/x64/libtoupcam.so",
            "-Wl,-rpath,'$$ORIGIN'"
          ],
          "cflags": ["-fexceptions", "-std=c++20"],
          "cflags_cc": ["-fexceptions"]
        }]
      ]
    }
  ]
}
