import { NavDropdown } from 'react-bootstrap';
import { useTheme } from '../context/ThemeContext.jsx';

const OPTIONS = [
  { value: 'light', icon: '☀️', label: 'Light' },
  { value: 'dark', icon: '🌙', label: 'Dark' },
  { value: 'system', icon: '💻', label: 'Same as device' },
];

export default function ThemeSwitcher() {
  const { choice, theme, setChoice } = useTheme();
  const current = theme === 'dark' ? '🌙' : '☀️';

  return (
    <NavDropdown
      id="theme-nav"
      align="end"
      title={<span aria-label={`Colour theme: ${OPTIONS.find((o) => o.value === choice).label}`}>{current}<span className="d-sm-none ms-1">Theme</span></span>}
    >
      {OPTIONS.map((o) => (
        <NavDropdown.Item
          key={o.value}
          as="button"
          active={choice === o.value}
          aria-pressed={choice === o.value}
          onClick={() => setChoice(o.value)}
        >
          <span aria-hidden="true" className="me-2">{o.icon}</span>{o.label}
        </NavDropdown.Item>
      ))}
    </NavDropdown>
  );
}
