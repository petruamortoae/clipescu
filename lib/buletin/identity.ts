/** "Radu Cut" is shown as "@raducut" on the Buletin. */
export const handleOf = (name: string) => "@" + name.toLocaleLowerCase("ro").replace(/[\s@]+/g, "");

export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]).join("").toLocaleUpperCase("ro");
