; What our installer does beyond Tauri's.
;
; Windows keeps a notification in its notification centre only if the shortcut in the Start menu also names a "toast
; activator". Without one a reminder is gone as soon as its banner is, and the app can't find it to take it away. The id
; may be any, as long as nothing else has it, and nothing has to be registered under it, because our clicks open an
; address. Microsoft calls it a stub CLSID. It goes with the shortcut when the app is uninstalled.
;
; Also after an update, which keeps the old shortcut.

!macro NSIS_HOOK_POSTINSTALL
  !if "${BUNDLEID}" == "app.goalwren.desktop"
    !define TOAST_ACTIVATOR "{fe895ba6-8590-4b61-9002-402efffd1d62}"
  !else
    !define TOAST_ACTIVATOR "{2de55168-fd9c-43da-b42e-b2994881411d}"
  !endif
  ${If} ${FileExists} "$SMPROGRAMS\${PRODUCTNAME}.lnk"
    !insertmacro SetToastActivator "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  ${EndIf}
!macroend

; The same steps as SetLnkAppUserModelId in Tauri's shell.nsh, for another property. It uses $0 to $5.
!macro SetToastActivator shortcut
  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
  ${If} $0 P<> 0
    ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
    ${If} $1 P<> 0
      Push "${shortcut}"
      ${IPersistFile::Load} $1 '(s, ${STGM_READWRITE})'
      ${IUnknown::QueryInterface} $0 '("${IID_IPropertyStore}",.r2)'
      ${If} $2 P<> 0
        System::Call '*(&g16)("${TOAST_ACTIVATOR}")p.r3'
        System::Call '*${SYSSTRUCT_PROPERTYKEY}(${PKEY_AppUserModel_ToastActivatorCLSID})p.r4'
        System::Call '*${SYSSTRUCT_PROPVARIANT}(${VT_CLSID},,&i${NSIS_PTR_SIZE} $3)p.r5'
        ${IPropertyStore::SetValue} $2 '($4,$5)'
        System::Free $3
        System::Free $4
        System::Free $5
        ${IPropertyStore::Commit} $2 ""
        ${IUnknown::Release} $2 ""
        Push "${shortcut}"
        ${IPersistFile::Save} $1 '(s,1)'
      ${EndIf}
      ${IUnknown::Release} $1 ""
    ${EndIf}
    ${IUnknown::Release} $0 ""
  ${EndIf}
!macroend
