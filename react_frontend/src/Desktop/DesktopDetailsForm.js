import React, { Component } from 'react';
import Form from 'react-bootstrap/Form';
import $ from 'jquery';
import { useNavigate } from 'react-router-dom';
import './DesktopDetailsForm.css'
import DesktopIcon from '../assets/form_top_element.png'

function importAll(r) {
    let images = {};
    r.keys().forEach((item, index) => { images[item.replace('./', '')] = r(item); });
    return images
}

function isMobile() {
    let check = false;
    // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
    (function (a) { if (/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a) || /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0, 4))) check = true; })(navigator.userAgent || navigator.vendor || window.opera);
    return check;
}
const images = importAll(require.context('../assets', false, /\.(png|jpe?g|svg)$/));
const date = new Date();
const time = date.getMonth();
const DESKTOP_TEXT_IMAGE_CHANGE_GROUP = [
    ['Tutoring', images['tutoring.png'].default],
    ['College', images['college.png'].default],
    ['Institute', images['institute.png'].default],
    ['School', images['school.png'].default],
    ['Training Center', images['training_center.png'].default],
    ['Academy', images['academy.png'].default],
    ['Coaching Classes', images['coaching.png'].default]
]
const DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY = [
    ['Master Minds', '4 Lakh+'],
    ['MCQ Zone', '2.75 Lakh+'],
    ['Tayari Adda', '10 Lakh+'],
    ['Parth Academy', '8 Lakh+'],
    ['Target with PS Parihar', '9.75 Lakh+'],
    ['VS Classes', '5 Lakh+']
]
//Adding offer ribbon image
const DESKTOP_CHANGING_IMG_RIBBON_ARRAY = [
    images['1.png'].default,
    images['2.png'].default,
    images['3.png'].default,
    images['4.png'].default,
    images['5.png'].default,
    images['6.png'].default,
    images['7.png'].default,
    images['8.png'].default,
    images['9.png'].default,
    images['10.png'].default,
    images['11.png'].default,
    images['12.png'].default
]
const url_all_params = new URLSearchParams(window.location.search);
let url_param = {
    utm_medium: url_all_params.get('utm_medium') ? url_all_params.get('utm_medium') : null,
    utm_source: url_all_params.get('utm_source') ? url_all_params.get('utm_source') : null,
    utm_campaign: url_all_params.get('utm_campaign') ? url_all_params.get('utm_campaign') : null,
}
class DesktopDetailsFormBase extends Component {
    constructor(props) {
        super(props)
        this.state = {
            FirstName: '',
            EmailAddress: '',
            Mobile: '',
            JobTitle: '',
            mx_City: '',
            mx_Do_You_Have_a_Coaching_Centre: '',
            mx_Number_of_students: '',
            Note: '',
            SourceMedium: url_param.utm_medium,
            Source: url_param.utm_source,
            SourceCampaign: url_param.utm_campaign,
            mx_Source_URL: window.location.href,
            utm_medium: url_param.utm_medium ? url_param.utm_medium : (isMobile() ? 'MWeb' : 'Web'),
            utm_source: url_param.utm_source ? url_param.utm_source : 'Gibbon LP',
            utm_campaign: url_param.utm_campaign ? url_param.utm_campaign : 'Organic Search',
            disabled: false,
            text_idx: 0,
            ribbon_image_idx: '',
        }
    }

    handleSubmit = (event) => {
        event.preventDefault();
        // Disable button
        if (this.state.disabled) {
            return;
        }
        this.setState({ disabled: true });
        const data = this.state;
        data.mx_Do_You_Have_a_Coaching_Centre = $('#coaching-yes').prop('checked') ? "Yes" : "No";
        data.action = "gibbon_ppc_landing_page";
        let url = "https://testseries.edugorilla.com/api/v1/gen_leadsquared_lead";
        let navigate = this.props.navigate;
        $.post(url, data).done(function (response) {
            if (response.status) {
                navigate('/submitted');
            } else {
                alert(response.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
        this.setState({ disabled: false });

    }

    handleInputChange = (event) => {
        event.preventDefault()
        this.setState({
            [event.target.name]: event.target.value
        })
    }

    studentCountShow = () => {
        if ($("input[name='mx_Do_You_Have_a_Coaching_Centre']:checked").val() === 'option1') {
            $("#student_count_container").show();
            $("#student_number").prop('required', true);
        } else {
            $("#student_count_container").hide();
            $("#student_number").prop('required', false);
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let currentIdx = this.state.text_idx;
            $(".first_fold_text_and_image_change").fadeOut(400, () => {
                this.setState({ text_idx: currentIdx + 1 });
                $(".first_fold_text_and_image_change").fadeIn();
            });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }

    componentWillMount() {
        this.setState({ ribbon_image_idx: DESKTOP_CHANGING_IMG_RIBBON_ARRAY[time] })
    }

    render() {
        const { FirstName } = this.state
        const { EmailAddress } = this.state
        const { Mobile } = this.state
        const { mx_City } = this.state
        const { mx_Number_of_students } = this.state
        const { Note } = this.state
        return (
            <div className="desktop_banner">
                <div className="desktop_main_container">
                    <div className="container-fluid">
                        <div className="row item-center">
                            <div className="col-md-3 col-xl-5">
                                <div className="heading_container">
                                    <p className="desktop_banner_heading1"> Earn Up To<br /> ₹3 Lakh+ Per<br /> Month From your<br />
                                        <span className="desktop_underline first_fold_text_and_image_change"> {DESKTOP_TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % DESKTOP_TEXT_IMAGE_CHANGE_GROUP.length][0]}</span>
                                    </p>
                                    <p className="desktop_banner_heading2">Using the Complete<br /> Educational<br /> Solution by
                                        <span className="desktop_underLine"> Gibbon</span>
                                    </p>
                                </div>
                            </div>
                            <div className="col-md-4 col-xl-4" style={{ marginLeft: "-10em" }}>
                                <div className="desktop_brand_img_container">
                                    <img width="100%" src={DESKTOP_TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % DESKTOP_TEXT_IMAGE_CHANGE_GROUP.length][1]} alt='brand' className='desktop_brand_img first_fold_text_and_image_change' />
                                </div>
                            </div>
                            <div className="col-md-5 col-xl-3" style={{ marginLeft: "8%" }}>
                                <div className="desktop_form_container" id="getStarted">
                                    <div className="desktop_form_wrapper">
                                        <img src={this.state.ribbon_image_idx} className="desktop_ribbon ribbon_img" alt='ribbon' />
                                        <p className='desktop_formHeading'>Yes, I’d Like To Start My <br />Online Academy</p>
                                        <Form onSubmit={this.handleSubmit} disabled={this.state.disabled} className="form_text" >
                                            <Form.Group className="mb-3" controlId="formBasicName">
                                                <Form.Label className="form_label">Name<span className="text_red">*</span></Form.Label>
                                                <Form.Control value={FirstName} className="desktop_selectMenu" name='FirstName' onChange={this.handleInputChange} type="text" required />
                                            </Form.Group>
                                            <Form.Group className="mb-3" controlId="formBasicEmail">
                                                <Form.Label className="form_label">Email<span className="text_red">*</span></Form.Label>
                                                <Form.Control value={EmailAddress} className="desktop_selectMenu" name='EmailAddress' onChange={this.handleInputChange} type="email" required />
                                            </Form.Group>
                                            <Form.Group className="mb-3" controlId="formBasicMobile">
                                                <Form.Label className="form_label">Mobile<span className="text_red">*</span></Form.Label>
                                                <Form.Control value={Mobile} className="desktop_selectMenu" name='Mobile' onChange={this.handleInputChange} type="number" required />
                                            </Form.Group>
                                            <Form.Group className="mb-3" controlId="formBasicproffesion">
                                                <Form.Label className="form_label">I am<span className="text_red">*</span></Form.Label><br />
                                                <select name='JobTitle' className="desktop_selectMenu" type="text" required onChange={this.handleInputChange} >
                                                    <option className="selectmenu_option"></option>
                                                    <option className="selectmenu_option" value="a CEO">a CEO</option>
                                                    <option className="selectmenu_option" value="a CTO">a CTO</option>
                                                    <option className="selectmenu_option" value="a CFO">a CFO</option>
                                                    <option className="selectmenu_option" value="a MD">a MD</option>
                                                    <option className="selectmenu_option" value="a BOD">a BOD</option>
                                                    <option className="selectmenu_option" value="a Teacher">a Teacher</option>
                                                    <option className="selectmenu_option" value="a principal">a principal</option>
                                                    <option className="selectmenu_option" value="an Owner">an Owner</option>
                                                    <option className="selectmenu_option" value="a Coach">a Coach</option>
                                                    <option className="selectmenu_option" value="a Publisher">a Publisher</option>
                                                    <option className="selectmenu_option" value="Student or a Learner">Student or a Learner</option>
                                                </select>
                                            </Form.Group>
                                            <Form.Group className="mb-3" controlId="formBasicCity">
                                                <Form.Label className="form_label">City<span className="text_red">*</span></Form.Label>
                                                <Form.Control value={mx_City} className="desktop_selectMenu" name="mx_City" onChange={this.handleInputChange} type="text" required />
                                            </Form.Group>
                                            <Form.Group className="mb-3">
                                                <Form.Label className="form_label" style={{ paddingBottom: "1.5%" }}> Do You Have a Coaching Centre?<span className="text_red">*</span></Form.Label><br />
                                                <div className="form-check form-check-inline" name="mx_Do_You_Have_a_Coaching_Centre" style={{ paddingLeft: "0" }}>
                                                    <input type="radio" name="mx_Do_You_Have_a_Coaching_Centre" id="coaching-yes" value="option1" onChange={this.studentCountShow} required />
                                                    <label className="form_label" style={{ marginLeft: "0.2rem" }} htmlFor="coaching-yes">Yes</label>
                                                </div>
                                                <div class="form-check form-check-inline" style={{ marginLeft: "-1rem" }}>
                                                    <input type="radio" name="mx_Do_You_Have_a_Coaching_Centre" id="coaching-no" value="option2" onChange={this.studentCountShow} />
                                                    <label className="form_label" style={{ marginLeft: "0.2rem" }} htmlFor="coaching-no">No</label>
                                                </div>
                                            </Form.Group>
                                            <Form.Group className="mb-3" id="student_count_container" style={{ display: "none" }}>
                                                <Form.Label className="form_label" style={{ marginTop: "-5%" }}>How many students does your coaching centre has?<span className="text-red" className="text_red">*</span></Form.Label>
                                                <Form.Control value={mx_Number_of_students} className="desktop_selectMenu" name="mx_Number_of_students" id="student_number" onChange={this.handleInputChange} type="number" />
                                            </Form.Group>
                                            <Form.Group className="mb-3" controlId="formBasicTextArea">
                                                <Form.Group className="mb-3" controlId="exampleForm.ControlTextarea1">
                                                    <Form.Label className="form_label" style={{ marginTop: "-2%" }}>Remarks</Form.Label><br />
                                                    <Form.Control value={Note} className="desktop_selectMenu" name="Note" onChange={this.handleInputChange} type="textarea" rows={2} size="sm" />
                                                </Form.Group>
                                            </Form.Group>
                                            <br />
                                            <div>
                                                <button type="submit" value="submit" className='desktop_button1'><span className='desktop_buttonContent1'>Get Details</span></button>
                                            </div>
                                            <p className="desktop_formEnd">Join 3000+ Happy Brands</p>
                                        </Form>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="desktop_solution_card_top_heading_container">
                        <p className="desktop_solution_card_heading2">Start Your <span className="desktop_solution_card_heading2_red">Online Educational Academy <br /></span>in just
                            <span className="desktop_solution_card_heading2_red" className="desktop_solution_card_text_underline"> 30 Minutes</span>
                        </p>
                        <div className="desktop_solution_card_arrow_container">
                            <a href="#arrow_trigger"><div className="desktop_solution_card_arrow"></div></a>
                        </div>
                        <div className='desktop_form_top_element' >
                            <img src={DesktopIcon} alt='desktop_brand' className='desktop_img' />
                            <p className='desktop_content_xyz'><span className="first_fold_text_and_image_change">{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][0]}</span><br />
                                <span className='desktop_static'> has earned </span> <span className='desktop_dynamic1 first_fold_text_and_image_change'>{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][1]}</span><br />
                                <span className='desktop_static'>with</span> <span className='desktop_dynamic2'>Gibbon</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}
function DesktopdetailsForm(props) {
    let navigate = useNavigate();
    return <DesktopDetailsFormBase {...props} navigate={navigate} />
}
export default DesktopdetailsForm
