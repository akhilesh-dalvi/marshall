/** A paw print in the colour of the text beside it. */
export function Paw() {
  return (
    <svg className="paw" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
      <path d="M10 9.4c2.6 0 5.4 3 5.4 5.6 0 1.9-1.4 2.8-2.9 2.8-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-1.5 0-2.9-.9-2.9-2.8 0-2.6 2.8-5.6 5.4-5.6Z" />
      <ellipse cx="7.3" cy="4.9" rx="1.9" ry="2.6" />
      <ellipse cx="12.7" cy="4.9" rx="1.9" ry="2.6" />
      <ellipse cx="3.3" cy="9.3" rx="1.7" ry="2.3" transform="rotate(-20 3.3 9.3)" />
      <ellipse cx="16.7" cy="9.3" rx="1.7" ry="2.3" transform="rotate(20 16.7 9.3)" />
    </svg>
  );
}
