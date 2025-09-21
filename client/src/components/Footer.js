import React from 'react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-secondary-200">
      <div className="container mx-auto px-4 py-6 text-sm text-secondary-600 flex flex-col sm:flex-row gap-2 sm:gap-0 items-center justify-between">
        <p>© {new Date().getFullYear()} WP Themes. All rights reserved.</p>
        <p>Built with ❤️ for WordPress creators.</p>
      </div>
    </footer>
  );
}
