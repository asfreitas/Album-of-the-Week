import { useState } from 'react';
import { useCookies } from 'react-cookie';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import { API_URL } from '../../config';
import { postData } from '../../helpers/fetch';

import '../../styles/header.css';

export default function Login() {
    const [, setCookie] = useCookies(['user', 'loggedin']);
    const [wrongLogin, setWrongLogin] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);

        try {
            const user = await postData(API_URL + '/backend/users/login', undefined, {
                username: form.get('username'),
                password: form.get('password')
            });
            setCookie('user', user, { path: '/' });
            setCookie('loggedin', true, { path: '/' });
            setWrongLogin(false);
        }
        catch (error) {
            console.error(error);
            setWrongLogin(true);
        }
    }

    return (
        <Form onSubmit={handleSubmit}>
            <Row>
                <Col>
                    <Form.Control
                        type='text'
                        placeholder='username'
                        aria-label='username'
                        name='username'
                        autoComplete='username'
                    />
                </Col>
                <Col>
                    <Form.Control
                        type='password'
                        placeholder='password'
                        aria-label='password'
                        name='password'
                        autoComplete='current-password'
                    />
                </Col>
                <Col>
                    <Button variant='primary' type='submit'>
                        Login
                    </Button>
                </Col>
            </Row>
            {wrongLogin && (
                <Row>
                    <Alert variant='danger'>
                        You have entered an invalid username or password
                    </Alert>
                </Row>
            )}
        </Form>
    );
}
