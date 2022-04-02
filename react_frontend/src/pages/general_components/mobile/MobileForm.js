import React, { Component } from 'react'
import Form from 'react-bootstrap/Form'
import $ from 'jquery'
import { useNavigate } from 'react-router-dom'
import './MobileForm.css'

const path_name = window.location.pathname
const url_all_params = new URLSearchParams(window.location.search);

let url_param = {
    utm_medium: url_all_params.get('utm_medium') ? url_all_params.get('utm_medium') : (window.innerWidth <= 992 ? 'MWeb' : 'Web'),
    utm_source: url_all_params.get('utm_source') ? url_all_params.get('utm_source') : 'Gibbon LP',
    utm_campaign: url_all_params.get('utm_campaign') ? url_all_params.get('utm_campaign') : 'Organic Search',
}

class MobileForm extends Component {
    constructor(props) {
        super(props)
        this.state = {
            form: {
                FirstName: '',
                EmailAddress: '',
                Mobile: '',
                JobTitle: '',
                mx_InterestedIn: '',
                other_interested_in: '',
                mx_City: '',
                mx_Do_You_Have_a_Coaching_Centre: '',
                mx_Number_of_students: '',
                Note: '',
                SourceMedium: url_param.utm_medium,
                Source: url_param.utm_source,
                SourceCampaign: url_param.utm_campaign,
                mx_Source_URL: window.location.href,
                utm_medium: url_param.utm_medium ? url_param.utm_medium : (window.innerWidth <= 992 ? 'MWeb' : 'Web'),
                utm_source: url_param.utm_source ? url_param.utm_source : 'Gibbon LP',
                utm_campaign: url_param.utm_campaign ? url_param.utm_campaign : 'Organic Search'
            },
            disabled: false,
        }
    }

    handleSubmit = (event) => {
        event.preventDefault();
        // Disable button
        if (this.state.disabled) {
            return;
        }
        this.setState({ disabled: true });
        const data = this.state.form;
        data.action = "gibbon_ppc_landing_page";
        let url = "https://testseries.edugorilla.com/api/v1/gen_leadsquared_lead";
        let navigate = this.props.navigate;
        $.post(url, data).done((response) => {
            if (response.status) {
                navigate('/submitted');
            } else {
                alert(response.msg);
                this.setState({ disabled: false });
            }
        }).fail(() => {
            alert("Server side error");
            this.setState({ disabled: false });
        });
    }

    handleInputChange = (event) => {
        this.setState({
            form: {
                ...this.state.form,
                [event.target.name]: event.target.value
            }
        })
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Form onSubmit={this.handleSubmit} className="form_text" >
                        <Form.Group className="mb-3">
                            <Form.Label style={{ lineHeight: "0.6em" }} >Name<span className="text-red">*</span></Form.Label>
                            <Form.Control className="select_menu" name='FirstName' onChange={this.handleInputChange} type="text" required />
                        </Form.Group>
                        <Form.Group className="mb-3" >
                            <Form.Label style={{ lineHeight: "0.6em" }}>Email<span className="text-red">*</span></Form.Label>
                            <Form.Control className="select_menu" name='EmailAddress' onChange={this.handleInputChange} type="email" required />
                        </Form.Group>
                        <Form.Group className="mb-3" >
                            <Form.Label style={{ lineHeight: "0.6em" }}>Mobile<span className="text-red">*</span></Form.Label>
                            <Form.Control className="select_menu" name='Mobile' onChange={this.handleInputChange} type="tel" maxLength="10" required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label style={{ lineHeight: "0.6em" }}>I am<span className="text-red">*</span></Form.Label><br />
                            <select name='JobTitle' className="select_menu" type="select" required onChange={this.handleInputChange} >
                                <option ></option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A CEO">A CEO</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A CTO">A CTO</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A CFO">A CFO</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A MD">A MD</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A BOD">A BoD</option>
                                <option value="A Teacher">A Teacher</option>
                                <option value="A principal">A Principal</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="An Owner">An Owner</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A Coach">A Coach</option>
                                <option style={{ display: path_name === '/coaching' ? 'none' : 'block' }} value="A Publisher">A Publisher</option>
                                <option value="Student or a Learner">Student or a Learner</option>
                                <option style={{ display: path_name === '/coaching' ? 'block' : 'none' }} value="A Professor">A Professor</option>
                                <option style={{ display: path_name === '/coaching' ? 'block' : 'none' }} value="A Lecturer">A Lecturer</option>
                            </select>
                        </Form.Group>
                        <Form.Group className="mb-2" controlId="formBasicproffesion">
                            <Form.Label style={{ lineHeight: "0.6em" }}>Interested In<span className="text_red">*</span></Form.Label><br />
                            <select className="select_menu" name='mx_InterestedIn' type="select" onChange={this.handleInputChange} required >
                                <option ></option>
                                <option value="Starting Online Education Business">Starting Online Education Business</option>
                                <option value="Live Classes For Own Institute">Live Classes For Own Institute</option>
                                <option value="White Label Test Series Portal">White Label Test Series Portal</option>
                                <option value="Other">Other</option>
                            </select>
                        </Form.Group>
                        <Form.Group style={{ marginBottom: "0.5em", display: this.state.form.mx_InterestedIn === 'Other' ? 'block' : 'none' }}>
                            <Form.Control name="other_interested_in" className="select_menu" type="text" placeholder="Mention your interest" onChange={this.handleInputChange} required={this.state.form.mx_InterestedIn === 'Other' ? true : false} />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label style={{ lineHeight: "0.6em" }}>City<span className="text-red">*</span></Form.Label>
                            <Form.Control className="select_menu" name="mx_City" onChange={this.handleInputChange} type="text" required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label style={{ lineHeight: "0.6em", display: path_name === '/school' ? 'none' : 'block' }}> Do You Have a Coaching Centre?<span className="text-red">*</span></Form.Label>
                            <Form.Label style={{ lineHeight: "0.6em", display: path_name === '/school' ? 'block' : 'none' }}> Do You Have a School?<span className="text-red">*</span></Form.Label>
                            <div className="form-check form-check-inline" name="mx_Do_You_Have_a_Coaching_Centre" >
                                <input className="form-check-input" type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="Yes" onChange={this.handleInputChange} required />
                                <label className="form-check-label" >Yes</label>
                            </div>
                            <div className="form-check form-check-inline" style={{ marginLeft: "5%" }}>
                                <input className="form-check-input" type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="No" onChange={this.handleInputChange} />
                                <label className="form-check-label" >No</label>
                            </div>
                        </Form.Group>
                        <Form.Group className="mb-3" style={{ marginTop: "1em", display: this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? 'block' : 'none' }}>
                            <Form.Label style={{ lineHeight: "1em", marginTop: "-0.7em", display: path_name === '/school' ? 'none' : 'block' }}>How many students does your coaching centre has?<span className="text-red">*</span></Form.Label>
                            <Form.Label style={{ lineHeight: "1em", marginTop: "-0.7em", display: path_name === '/school' ? 'block' : 'none' }}>How many students does your school has?<span className="text-red">*</span></Form.Label>
                            <Form.Control className="select_menu" name="mx_Number_of_students" onChange={this.handleInputChange} required={this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? true : false} type="number" />
                        </Form.Group>
                        <Form.Group className="mb-3" >
                            <Form.Label style={{ lineHeight: "0.6em" }}>Remarks</Form.Label><br />
                            <Form.Control className="select_menu" name="Note" onChange={this.handleInputChange} type="textarea" rows={2} size="sm" />
                        </Form.Group>
                    </Form>
                </div>
                <br />
                <div className="col-12">
                    <button type="submit" value="submit" className='button1' disabled={this.state.disabled}><span className='button_content1'>Get Details</span></button>
                    <p className="form_end" style={{ display: path_name === '/school' ? 'none' : 'block' }}>Join 3000+ Happy Brands</p>
                    <p className="form_end" style={{ display: path_name === '/school' ? 'block' : 'none' }}>Join 3000+ Happy Schools</p>
                </div>
            </div>
        )
    }
}

export default function (props) {
    let navigate = useNavigate();
    return <MobileForm {...props} navigate={navigate} />;
}


