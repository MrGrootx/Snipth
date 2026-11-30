#define WIN32_LEAN_AND_MEAN
#ifndef UNICODE
#define UNICODE
#endif
#include <windows.h>
#include <stdio.h>
#include <string.h>

#define VK_DUMMY 0xFF
#define VK_S 0x53

static HHOOK g_hook;
static DWORD g_mainThread;
static HANDLE g_signal;          
static volatile LONG g_pending;   
static BOOL g_swallowingS;         
static CRITICAL_SECTION g_stdoutLock;

static void writeLine(const char *line) {
  HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
  DWORD written = 0;
  EnterCriticalSection(&g_stdoutLock);
  WriteFile(out, line, (DWORD)strlen(line), &written, NULL);
  WriteFile(out, "\n", 1, &written, NULL);
  LeaveCriticalSection(&g_stdoutLock);
}

static BOOL isDown(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }

static void tapDummyKey(void) {
  INPUT inputs[2];
  ZeroMemory(inputs, sizeof(inputs));
  inputs[0].type = INPUT_KEYBOARD;
  inputs[0].ki.wVk = VK_DUMMY;
  inputs[1] = inputs[0];
  inputs[1].ki.dwFlags = KEYEVENTF_KEYUP;
  SendInput(2, inputs, sizeof(INPUT));
}


static LRESULT CALLBACK onKeyEvent(int code, WPARAM message, LPARAM data) {
  if (code == HC_ACTION) {
    const KBDLLHOOKSTRUCT *key = (const KBDLLHOOKSTRUCT *)data;
    BOOL isKeyDown = message == WM_KEYDOWN || message == WM_SYSKEYDOWN;

    if (key->vkCode == VK_S) {
      if (isKeyDown) {
        if (g_swallowingS) {
          return 1;  
        }
        BOOL win = isDown(VK_LWIN) || isDown(VK_RWIN);
        BOOL shift = isDown(VK_SHIFT);
        BOOL otherModifier = isDown(VK_CONTROL) || isDown(VK_MENU);
        if (win && shift && !otherModifier) {
          g_swallowingS = TRUE;
          tapDummyKey();
          InterlockedIncrement(&g_pending);
          SetEvent(g_signal);
          return 1;
        }
      } else if (g_swallowingS) {
        g_swallowingS = FALSE;
        return 1;  
      }
    }
  }
  return CallNextHookEx(g_hook, code, message, data);
}

static DWORD WINAPI reporterThread(LPVOID unused) {
  (void)unused;
  for (;;) {
    if (WaitForSingleObject(g_signal, INFINITE) != WAIT_OBJECT_0) {
      return 0;
    }
    while (InterlockedExchangeAdd(&g_pending, 0) > 0) {
      InterlockedDecrement(&g_pending);
      writeLine("shortcut");
    }
  }
}

static DWORD WINAPI stdinThread(LPVOID unused) {
  (void)unused;
  HANDLE in = GetStdHandle(STD_INPUT_HANDLE);
  char buffer[256];
  DWORD read = 0;
  while (ReadFile(in, buffer, sizeof(buffer) - 1, &read, NULL) && read > 0) {
    buffer[read] = '\0';
    if (strstr(buffer, "quit") != NULL) {
      break;
    }
  }
  PostThreadMessage(g_mainThread, WM_QUIT, 0, 0);
  return 0;
}

int main(void) {
  char line[64];
  InitializeCriticalSection(&g_stdoutLock);
  g_mainThread = GetCurrentThreadId();

  HANDLE mutex = CreateMutexW(NULL, TRUE, L"Local\\SniplyKeyhook");
  if (mutex == NULL || GetLastError() == ERROR_ALREADY_EXISTS) {
    writeLine("error busy 0");
    return 3;
  }

  g_signal = CreateEventW(NULL, FALSE, FALSE, NULL);
  if (g_signal == NULL) {
    sprintf_s(line, sizeof(line), "error event %lu", GetLastError());
    writeLine(line);
    return 2;
  }

  SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_ABOVE_NORMAL);

  g_hook = SetWindowsHookExW(WH_KEYBOARD_LL, onKeyEvent, GetModuleHandleW(NULL), 0);
  if (g_hook == NULL) {
    sprintf_s(line, sizeof(line), "error hook %lu", GetLastError());
    writeLine(line);
    return 2;
  }

  CreateThread(NULL, 0, reporterThread, NULL, 0, NULL);
  CreateThread(NULL, 0, stdinThread, NULL, 0, NULL);

  sprintf_s(line, sizeof(line), "ready %lu", GetCurrentProcessId());
  writeLine(line);

  MSG message;
  while (GetMessageW(&message, NULL, 0, 0) > 0) {
    TranslateMessage(&message);
    DispatchMessageW(&message);
  }

  UnhookWindowsHookEx(g_hook);
  writeLine("bye");
  ReleaseMutex(mutex);
  CloseHandle(mutex);
  return 0;
}
