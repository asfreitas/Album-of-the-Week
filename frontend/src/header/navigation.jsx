import { Link, useLocation } from 'react-router';
import { useCookies } from 'react-cookie';
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import NavDropdown from 'react-bootstrap/NavDropdown';
import Login from '../components/login/login';
import { useCurrentUser } from '../hooks/useCurrentUser';

import '../styles/header.css';

const links = [
    { path: '/', label: 'Albums' },
    { path: '/year', label: 'Years' },
    { path: '/search', label: 'Add New Album' }
];

function Signin() {
    const user = useCurrentUser();
    const [, , removeCookie] = useCookies(['user']);

    if (!user) {
        return (
            <div className='login float-end'>
                <Login />
            </div>
        );
    }

    return (
        <Nav>
            <NavDropdown id='user-menu' title={user.username} align='end'>
                <NavDropdown.Item id='logout-button' onClick={() => removeCookie('user', { path: '/' })}>
                    Logout
                </NavDropdown.Item>
            </NavDropdown>
        </Nav>
    );
}

export default function Navigation() {
    const { pathname } = useLocation();

    return (
        <Navbar collapseOnSelect expand='lg' bg='dark' variant='dark'>
            <Container fluid>
                <Navbar.Toggle aria-controls='offcanvasNavbar' />
                <Navbar.Collapse id='offcanvasNavbar'>
                    <Nav className='me-auto my-1 my-lg-0' activeKey={pathname}>
                        <Navbar.Brand as={Link} to='/albums/weekly'>Album of the Week</Navbar.Brand>
                        {links.map(({ path, label }) => (
                            <Nav.Link key={path} as={Link} to={path} eventKey={path}>{label}</Nav.Link>
                        ))}
                    </Nav>
                    <Signin />
                </Navbar.Collapse>
            </Container>
        </Navbar>
    );
}
