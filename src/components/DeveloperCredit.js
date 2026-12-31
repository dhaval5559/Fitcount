import React from 'react';
import { FaGithub } from 'react-icons/fa';

export default function DeveloperCredit() {
  return (
    <footer className="card developer-credit">
      <a href="https://github.com/dhaval5559" target="_blank" rel="noopener noreferrer">
        <FaGithub className="developer-credit__logo" aria-hidden="true" />
        <span>
          Developer: <strong>dhaval5559</strong> · GitHub: https://github.com/dhaval5559
        </span>
      </a>
    </footer>
  );
}
