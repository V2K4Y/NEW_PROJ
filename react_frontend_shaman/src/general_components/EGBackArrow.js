import { Component } from 'react';
import { MdArrowBackIosNew } from 'react-icons/md';
import { withTranslation } from 'react-i18next';

class EGBackArrow extends Component {

    render() {
        return (
            <div style={{ display: 'inline-block', paddingLeft: '4px', paddingRight: '10px' }} onClick={this.props.onClick}>
                <MdArrowBackIosNew style={{ transform: this.props.i18n.language === 'ar' ? 'rotate(180deg)' : ''}}/>
            </div>
        )
    }
}

export default withTranslation()(EGBackArrow);