import React from 'react'
import './DesktopHeader.css'
import Navbar from 'react-bootstrap/Navbar';
import Container from 'react-bootstrap/Container';
import Whatsapp from '../../../assets/whatsapp_icon.png'
import Logo from '../../../assets/logo.png'

function DesktopHeader() {
    return (
        <Navbar bg="light" className=" desktop_main_container desktop_header">
            <Container>
                <Navbar.Brand className="desktop_gibbon_icon">
                    <img src={Logo} width="80%" height="auto" className="d-inline-block align-top" alt="logo" />
                </Navbar.Brand>
                <Navbar.Brand>
                    <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                        <div className="container">
                            <div className="desktop_connect row">
                                <div className="col-2 col-sm-2" style={{ padding: "0" }}>
                                    <img src={Whatsapp} className="desktop_whatsapp_icon d-inline-block align-top" alt="Connect" />
                                </div>
                                <div className="col-10 col-sm-2" style={{ textAlign: "center", padding: "0" }}>
                                    <p className='desktop_top_Content'>TALK TO EXPERTS</p>
                                    <p className='desktop_lower_content'>(10 AM to 7 PM)</p>
                                </div>
                            </div>
                        </div>
                    </a>
                </Navbar.Brand>
            </Container>
        </Navbar>
    )
}

export default DesktopHeader



