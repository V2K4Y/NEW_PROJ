import React from 'react'
import './Header.css'
import Navbar from 'react-bootstrap/Navbar'
import Container from 'react-bootstrap/Container'
import Whatsapp from '../../../assets/whatsapp_icon.png'
import Logo from '../../../assets/logo.png'

function Header() {
    return (
        <Navbar bg="light" className="header">
            <Container>
                <Navbar.Brand>
                    <img src={Logo} width="60%" height="auto" className="d-inline-block align-top" alt="logo" />
                </Navbar.Brand>
                <Navbar.Brand>
                    <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                        <div className="container">
                            <div className="connect row">
                                <div className="col-2 col-sm-2" style={{ padding: "0" }}>
                                    <img src={Whatsapp} style={{ paddingRight: "0.3em", paddingTop: "0.2em" }} className=" d-inline-block align-top" alt="Connect" />
                                </div>
                                <div className="col-10 col-sm-2" style={{ textAlign: "center", padding: "0" }}>
                                    <p className='top_content'>TALK TO EXPERTS</p>
                                    <p className='lower_content'>(10 AM to 7 PM)</p>
                                </div>
                            </div>
                        </div>
                    </a>
                </Navbar.Brand>
            </Container>
        </Navbar>
    )
}
export default Header
