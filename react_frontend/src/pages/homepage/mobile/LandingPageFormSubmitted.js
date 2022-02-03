import React from 'react'
import './LandingPageFormSubmitted.css'
import Button from 'react-bootstrap/Button';
import Header from './Header';
import Girl from '../../../assets/girl.png'

function LandingPageFormSubmitted() {
    return (
        <>
            <Header />
            <div className='form_submitted_template'>
                < h1 className='head1'><br /><br /> Thank you. You're All Set!</h1>
                <h2 className="head2">Our Expert will get in touch with<br /> you shortly.</h2>
                <div><img src={Girl} alt='Girl' className='girl' /></div>
                <h3 className="head3">Meanwhile, you can have a <br />look at the Demo Portal</h3>
                <a href="https://demo-site-2e8ab2.edugorilla.com/">
                    <Button className='demo_button' variant="danger"><p className='button_content2'>View Demo Portal</p></Button>
                </a>
                <br /><br /><br /><br/>
            </div>
        </>
    )
}
export default LandingPageFormSubmitted
