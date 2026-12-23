@echo off
rem SPDX-License-Identifier: Apache-2.0
rem The shop's server on Windows: detailcraft-server start (help topic "The shop's server"). Opened with two clicks, it starts.
if "%~1"=="" (
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "%~dp0detailcraft-server.mjs" start
  pause
) else (
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "%~dp0detailcraft-server.mjs" %*
)
