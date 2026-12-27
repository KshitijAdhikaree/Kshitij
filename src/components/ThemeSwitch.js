/* From Uiverse.io by abinandhs_7835 - https://uiverse.io/abinandhs_7835/shy-fox-63
 * MIT License, Copyright (c) abinandhs_7835 (Aion)
 */
import styles from "./ThemeSwitch.module.css";

export default function ThemeSwitch({ mode, setMode }) {
  const isDark = mode === "dark";
  const nextMode = isDark ? "light" : "dark";

  return (
    <button
      type="button"
      className={styles.themeSwitch}
      aria-label={`Switch to ${nextMode} mode`}
      aria-pressed={isDark}
      onClick={() => setMode(nextMode)}
    >
      <span className={styles.switchBg} aria-hidden="true">
        <span className={styles.skyStars}>
          <span className={`${styles.star} ${styles.star1}`}></span>
          <span className={`${styles.star} ${styles.star2}`}></span>
          <span className={`${styles.star} ${styles.star3}`}></span>
          <span className={`${styles.star} ${styles.star4}`}></span>
        </span>

        <span className={styles.skyClouds}>
          <span className={`${styles.cloud} ${styles.cloud1}`}></span>
          <span className={`${styles.cloud} ${styles.cloud2}`}></span>
        </span>

        <span className={styles.skyVault}>
          <span className={styles.sun}></span>
          <span className={styles.moon}>
            <span className={styles.craters}>
              <span className={`${styles.crater} ${styles.crater1}`}></span>
              <span className={`${styles.crater} ${styles.crater2}`}></span>
              <span className={`${styles.crater} ${styles.crater3}`}></span>
            </span>
          </span>
        </span>

        <span className={styles.landscape}>
          <span className={`${styles.mountain} ${styles.mountain1}`}></span>
          <span className={`${styles.mountain} ${styles.mountain2}`}></span>
          <span className={styles.terrain}></span>
          <span className={`${styles.tree} ${styles.tree1}`}></span>
          <span className={`${styles.tree} ${styles.tree2}`}></span>
          <span className={`${styles.tree} ${styles.tree3}`}></span>
        </span>
      </span>
    </button>
  );
}
