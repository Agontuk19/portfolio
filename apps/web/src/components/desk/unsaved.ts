// One editor is open at a time, so one flag is enough. The menu's links read it too.
let isUnsaved = false;

export function setUnsaved(value: boolean): void {
  isUnsaved = value;
}

/** For a link's `onNavigate`: asks before leaving an editor with unsaved changes. */
export function confirmLeaving(event: Readonly<{ preventDefault: () => void }>): void {
  if (isUnsaved && !window.confirm("Leave without saving your changes?")) event.preventDefault();
}
