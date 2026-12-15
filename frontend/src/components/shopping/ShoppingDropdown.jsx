import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const ShoppingDropdown = ({
    icon: Icon,
    count,
    label,
    to,
    children,
    showCount = false,
}) => {

    const [open, setOpen] = useState(false);

    const dropdownRef = useRef(null);


    // ---> Close dropdown on outside click or Escape

    useEffect(() => {

        if (!open) return;

        const handleOutsideClick = (event) => {

            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
                setOpen(false);
            }
        };

        const handleEscape = (event) => {

            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener(
            'pointerdown',
            handleOutsideClick
        );

        document.addEventListener(
            'keydown',
            handleEscape
        );

        return () => {

            document.removeEventListener(
                'pointerdown',
                handleOutsideClick
            );

            document.removeEventListener(
                'keydown',
                handleEscape
            );
        };

    }, [open]);


    return (
        <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            onBlur={(event) => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget
                    )
                ) {
                    setOpen(false);
                }
            }}
        >

            {/* Navbar Icon */}

            <Link
                to={to}
                aria-label={showCount ? `${label} (${count})` : label}
                aria-expanded={open}
                onClick={() => setOpen(false)}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-800 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
            >
                <Icon size={24} strokeWidth={1.8} />

                {showCount && count > 0 && (
                    <span
                        className="absolute right-0 top-0 inline-flex items-center justify-center rounded-full bg-indigo-600 font-semibold text-white"
                        style={{
                            height: '16px',
                            minWidth: '16px',
                            fontSize: '10px',
                            lineHeight: '1',
                            padding: '0 3px',
                            boxShadow: '0 0 0 2px white',
                        }}
                    >
                        {count > 99 ? '99+' : count}
                    </span>
                )}

            </Link>


            {/* Dropdown */}

            {open && (
                <div className="absolute right-0 top-full z-[60] hidden w-[340px] pt-3 md:block">

                    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl">

                        {children({
                            close: () => setOpen(false),
                        })}

                    </div>

                </div>
            )}

        </div>
    );
};

export default ShoppingDropdown;